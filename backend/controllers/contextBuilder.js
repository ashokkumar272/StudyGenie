// Token-efficient context assembly for main chat and side chat.
//
// Strategy:
//   1. Sliding window + all unsummarized messages: never drops messages between
//      compactions (at most WINDOW_SIZE + COMPACT_THRESHOLD - 1 unsummarized msgs).
//   2. Background rolling compaction: folds old main messages AND their linked
//      side-chat Q&As into ConversationMemory, and incrementally updates the
//      cross-session StudentProfile in one lite call with thinkingBudget = 0.
//   3. Cache-friendly system prompt order: static tutor persona -> cross-session
//      learner profile -> rolling session summary -> dynamic confusion & side digest.
//   4. Scoped side chat: fuzzy markdown-stripped excerpt matching around the
//      student's highlighted text, trigger question, and nearby next main messages.
//   5. Route-aware model & thinking control: flash-lite + thinkingBudget=0 for
//      compaction and side chat; flash + bounded thinkingBudget for main chat.

const Message = require("../models/message");
const ConversationMemory = require("../models/conversationMemory");
const StudentProfile = require("../models/studentProfile");
const geminiService = require("./geminiService");
const azureOpenAIService = require("./azureOpenAIService");

const WINDOW_SIZE = 6; // messages kept uncompacted after compaction runs
const COMPACT_THRESHOLD = 6; // fold once WINDOW_SIZE + COMPACT_THRESHOLD (12) msgs accumulate
const MAX_UNSUMMARIZED_FETCH = 40; // safety ceiling if background compaction ever lagged
const MAX_PROMPT_TOKENS = 3200; // budget for turn history (excludes system prompt)
const OLD_MSG_CHAR_CAP = 1200; // cap for older messages in the window
const SIDE_WINDOW_SIZE = 6;
const SIDE_EXCERPT_RADIUS = 500;
const SIDE_SUMMARY_CHAR_CAP = 1200;
const NEARBY_MAIN_CHAR_CAP = 500;
const MAX_CONFUSION_POINTS = 20;

const MAIN_THINKING_BUDGET = Number.isFinite(
  Number(process.env.GEMINI_MAIN_THINKING_BUDGET)
)
  ? Number(process.env.GEMINI_MAIN_THINKING_BUDGET)
  : 768;

// Improvement G: Real tutor persona (placed first for prompt prefix caching)
const BASE_SYSTEM = `You are StudyGenie, an expert, encouraging personal tutor.
Teaching principles:
- Explain step by step, building intuition before formal definitions or formulas.
- Use concrete examples, analogies, or small code/worked snippets matched to the student's level.
- For homework or problem-solving questions, guide the student with clear reasoning steps and hints so they genuinely understand the method rather than just memorizing an answer.
- Match the student's preferred language and learning style when known.
- End substantive explanations with one short check-for-understanding question or quick practice prompt (skip this for simple greetings or meta requests).`;

const SIDE_ROLE_ADDENDUM = `
Side-chat mode:
- The student highlighted a specific passage from your earlier answer to ask a focused doubt.
- Clarify that exact concept directly using a fresh angle, simple analogy, or micro-example.
- Stay focused and concise (Skip the end-of-message check question unless directly helpful).`;

// In-memory per-session lock so concurrent messages don't trigger duplicate compactions (Issue #12)
const compactingSessions = new Set();

// Improvement B: Script- and code-aware token estimator (handles Indic scripts, CJK, and code symbols)
function estimateTokens(str) {
  if (!str) return 0;
  let asciiAlphaNum = 0;
  let asciiSymbols = 0;
  let nonAscii = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code > 127) {
      nonAscii++;
    } else if (
      (code >= 48 && code <= 57) ||
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      code === 32
    ) {
      asciiAlphaNum++;
    } else {
      asciiSymbols++;
    }
  }
  return Math.ceil(asciiAlphaNum / 4 + asciiSymbols / 1.8 + nonAscii / 1.1);
}

const toTurn = (role, text) => ({
  role: role === "user" ? "user" : "model",
  parts: [{ text }],
});

// Issue #13: Close any open ``` code fence when truncating
function clip(text, max) {
  if (!text) return "";
  if (text.length <= max) return text;
  let sliced = text.slice(0, max);
  const fences = sliced.match(/```/g);
  if (fences && fences.length % 2 === 1) {
    sliced = sliced.replace(/`{1,2}$/, "");
    return `${sliced}\n\`\`\`\n…[truncated]`;
  }
  return `${sliced} …[truncated]`;
}

// Merge consecutive same-role turns & drop leading model turns
function normalizeTurns(turns) {
  const out = [];
  for (const t of turns) {
    if (!t || !t.parts?.[0]?.text) continue;
    const last = out[out.length - 1];
    if (last && last.role === t.role) {
      last.parts[0].text += "\n\n" + t.parts[0].text;
    } else {
      out.push({ role: t.role, parts: [{ text: t.parts[0].text }] });
    }
  }
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}

// Bug #3: After trimming to budget, ensure we never leave a leading model turn
function trimToBudget(turns, budget) {
  let total = turns.reduce((n, t) => n + estimateTokens(t.parts[0].text), 0);
  while (turns.length > 1 && total > budget) {
    total -= estimateTokens(turns.shift().parts[0].text);
    while (turns.length > 1 && turns[0].role !== "user") {
      total -= estimateTokens(turns.shift().parts[0].text);
    }
  }
  while (turns.length && turns[0].role !== "user") {
    turns.shift();
  }
  return turns;
}

// Strip markdown syntax while maintaining an index map back to original string positions (Bug #4)
function normalizeMarkdownWithMap(str) {
  const len = str.length;
  // 0 = keep, 1 = skip syntax char, 2 = replace syntax boundary with space
  const mask = new Uint8Array(len);

  const markRange = (start, end, mode = 1) => {
    for (let i = Math.max(0, start); i < Math.min(len, end); i++) {
      mask[i] = mode;
    }
  };

  // 1. Code fence lines: ```lang or ```
  for (const m of str.matchAll(/```[a-zA-Z0-9_+-]*[ \t]*\r?\n?/g)) {
    markRange(m.index, m.index + m[0].length, 2);
  }

  // 2. Markdown images/links: ![alt](url) or [label](url) -> keep label, skip syntax & url
  for (const m of str.matchAll(/(!?\[)([^\]]*)(\]\([^)]*\))/g)) {
    const openLen = m[1].length;
    const labelLen = m[2].length;
    markRange(m.index, m.index + openLen, 1);
    markRange(m.index + openLen + labelLen, m.index + m[0].length, 1);
  }

  // 3. Block prefixes at start of lines: headings (#), blockquotes (>), bullets (-, *, +), numbered lists (1.)
  for (const m of str.matchAll(/^[ \t]*(?:#{1,6}[ \t]+|>[ \t]*|(?:[-*+]|\d+[.)])[ \t]+)/gm)) {
    markRange(m.index, m.index + m[0].length, 2);
  }

  // 4. Horizontal rules / table separator lines
  for (const m of str.matchAll(/^[ \t]*[-|: ]{3,}[ \t]*$/gm)) {
    if (m[0].includes("-") && (m[0].includes("|") || /^[- \t]+$/.test(m[0]))) {
      markRange(m.index, m.index + m[0].length, 2);
    }
  }

  // 5. Inline markdown formatting tokens (*, _, `, ~, |)
  for (let i = 0; i < len; i++) {
    if (mask[i] !== 0) continue;
    const ch = str[i];
    if (ch === "*" || ch === "`" || ch === "~") {
      mask[i] = 1;
    } else if (ch === "|") {
      mask[i] = 2;
    } else if (ch === "_") {
      // Only strip underscore when acting as emphasis delimiter (non-word boundary), preserve snake_case
      const prev = i > 0 ? str[i - 1] : " ";
      const next = i + 1 < len ? str[i + 1] : " ";
      if (!/[a-zA-Z0-9]/.test(prev) || !/[a-zA-Z0-9]/.test(next)) {
        mask[i] = 1;
      }
    }
  }

  const chars = [];
  const origIndices = [];
  let lastWasSpace = true; // trims leading spaces automatically

  for (let i = 0; i < len; i++) {
    if (mask[i] === 1) continue;
    const ch = mask[i] === 2 ? " " : str[i];
    if (/\s/.test(ch)) {
      if (!lastWasSpace) {
        chars.push(" ");
        origIndices.push(i);
        lastWasSpace = true;
      }
    } else {
      chars.push(ch.toLowerCase());
      origIndices.push(i);
      lastWasSpace = false;
    }
  }

  // Trim trailing space
  if (chars.length > 0 && chars[chars.length - 1] === " ") {
    chars.pop();
    origIndices.pop();
  }

  return { text: chars.join(""), origIndices };
}

function findSelectionSpan(content, selectedText) {
  if (!content || !selectedText) return null;

  // Fast path 1: exact match
  let exactIdx = content.indexOf(selectedText);
  if (exactIdx !== -1) {
    return { start: exactIdx, end: exactIdx + selectedText.length };
  }

  const trimmedSel = selectedText.trim();
  if (!trimmedSel) return null;

  // Fast path 2: trimmed exact match
  exactIdx = content.indexOf(trimmedSel);
  if (exactIdx !== -1) {
    return { start: exactIdx, end: exactIdx + trimmedSel.length };
  }

  // Fuzzy path: strip markdown & collapse whitespace on both sides
  const hay = normalizeMarkdownWithMap(content);
  const needle = normalizeMarkdownWithMap(trimmedSel).text;
  if (!needle || !hay.text) return null;

  const normIdx = hay.text.indexOf(needle);
  if (normIdx !== -1) {
    const origStart = hay.origIndices[normIdx];
    const origEnd = hay.origIndices[normIdx + needle.length - 1] + 1;
    return { start: origStart, end: origEnd };
  }

  // Anchor fallback: if DOM selection included non-markdown UI text (e.g., code language badge),
  // match prefix and/or suffix anchors of the selection
  const anchorLen = Math.min(36, Math.floor(needle.length * 0.45));
  if (anchorLen >= 10) {
    const prefix = needle.slice(0, anchorLen);
    const suffix = needle.slice(-anchorLen);
    const pIdx = hay.text.indexOf(prefix);
    if (pIdx !== -1) {
      const sIdx = hay.text.indexOf(suffix, pIdx);
      const origStart = hay.origIndices[pIdx];
      const origEnd =
        sIdx !== -1 && sIdx - pIdx <= needle.length * 2
          ? hay.origIndices[sIdx + suffix.length - 1] + 1
          : Math.min(content.length, origStart + trimmedSel.length);
      return { start: origStart, end: origEnd };
    }
    const sOnlyIdx = hay.text.indexOf(suffix);
    if (sOnlyIdx !== -1) {
      const origEnd = hay.origIndices[sOnlyIdx + suffix.length - 1] + 1;
      const origStart = Math.max(0, origEnd - trimmedSel.length);
      return { start: origStart, end: origEnd };
    }
  }

  return null;
}

// Excerpt of a long answer centred on the highlighted text (Bug #4)
function excerptAround(content, selectedText, radius = SIDE_EXCERPT_RADIUS) {
  if (!content) return "";
  if (content.length <= radius * 2 + (selectedText || "").length) return content;

  const span = findSelectionSpan(content, selectedText);
  if (!span) return clip(content, radius * 2);

  const start = Math.max(0, span.start - radius);
  const end = Math.min(content.length, span.end + radius);
  let slice = content.slice(start, end);

  // Close unbalanced code fence inside excerpt if needed
  const fences = slice.match(/```/g);
  if (fences && fences.length % 2 === 1) {
    slice += "\n```";
  }

  return (start > 0 ? "…" : "") + slice + (end < content.length ? "…" : "");
}

// Bug #6: Pair side-chat questions with their exact assistant reply via parentMessageId
function pairSideQAs(msgs) {
  const replyByParent = new Map();
  for (const m of msgs) {
    if (m.role === "assistant" && m.parentMessageId) {
      replyByParent.set(String(m.parentMessageId), m);
    }
  }

  const pairs = [];
  for (let i = 0; i < msgs.length; i++) {
    const m = msgs[i];
    if (m.role !== "user") continue;

    let reply = m._id ? replyByParent.get(String(m._id)) : null;
    // Legacy fallback only if assistant reply had no parentMessageId and shares the same side session
    if (
      !reply &&
      msgs[i + 1] &&
      msgs[i + 1].role === "assistant" &&
      !msgs[i + 1].parentMessageId &&
      (!m.chatSessionId || msgs[i + 1].chatSessionId === m.chatSessionId)
    ) {
      reply = msgs[i + 1];
    }

    pairs.push({
      questionId: m._id,
      linkedToMessageId: m.linkedToMessageId,
      selectedText: m.selectedText || "",
      question: m.content || "",
      answer: reply ? reply.content || "" : "",
      timestamp: m.timestamp,
    });
  }
  return pairs;
}

async function sideDigest(userId, mainThreadId, linkedIds) {
  if (!linkedIds.length) return "";
  const msgs = await Message.find({
    userId,
    mainThreadId,
    chatType: "side",
    isError: { $ne: true },
    linkedToMessageId: { $in: linkedIds },
  })
    .sort({ timestamp: 1 })
    .select("_id chatSessionId role content selectedText parentMessageId linkedToMessageId timestamp")
    .lean();

  const pairs = pairSideQAs(msgs);
  const lines = pairs.map(
    (p) =>
      `- On "${clip(p.selectedText.replace(/\s+/g, " "), 80)}": Q: ${clip(
        p.question.replace(/\s+/g, " "),
        120
      )} -> A: ${clip(p.answer.replace(/\s+/g, " "), 200)}`
  );
  return lines.slice(-4).join("\n");
}

function formatStudentProfile(profile) {
  if (!profile) return "";
  const parts = [];
  if (profile.level) parts.push(`- Level: ${clip(profile.level, 80)}`);
  if (profile.subjects?.length)
    parts.push(`- Subjects: ${profile.subjects.slice(0, 6).join(", ")}`);
  if (profile.preferredStyle)
    parts.push(`- Learning preferences: ${clip(profile.preferredStyle, 140)}`);
  if (profile.weakAreas?.length)
    parts.push(`- Needs reinforcement: ${profile.weakAreas.slice(0, 5).join(", ")}`);
  if (profile.masteredTopics?.length)
    parts.push(`- Solid/mastered: ${profile.masteredTopics.slice(0, 6).join(", ")}`);
  if (!parts.length) return "";
  return `Learner profile (across sessions):\n${parts.join("\n")}`;
}

function formatConfusionPoints(confusionPoints) {
  if (!Array.isArray(confusionPoints) || confusionPoints.length === 0) return "";
  const recent = confusionPoints.slice(-4);
  const lines = recent.map((cp) => {
    const snippet = cp.topic || clip((cp.selectedText || "").replace(/\s+/g, " "), 70);
    return `- "${snippet}": student asked "${clip(
      (cp.question || "").replace(/\s+/g, " "),
      110
    )}"`;
  });
  return `Points the student struggled with in side chat (check understanding naturally when relevant):\n${lines.join(
    "\n"
  )}`;
}

// Improvement I: Record a confusion point whenever the student asks a side-chat question
async function recordConfusionPoint({
  userId,
  mainThreadId,
  linkedToMessageId,
  selectedText,
  question,
  clarification,
}) {
  try {
    const point = {
      topic: clip((selectedText || "").replace(/\s+/g, " ").trim(), 90),
      selectedText: clip((selectedText || "").trim(), 300),
      question: clip((question || "").trim(), 300),
      clarification: clip((clarification || "").trim(), 450),
      linkedToMessageId: linkedToMessageId || null,
      timestamp: new Date(),
    };
    await ConversationMemory.findOneAndUpdate(
      { userId, chatSessionId: mainThreadId },
      {
        $push: {
          confusionPoints: {
            $each: [point],
            $slice: -MAX_CONFUSION_POINTS,
          },
        },
        $set: { updatedAt: new Date() },
      },
      { upsert: true }
    );
  } catch (err) {
    console.error("Failed to record confusion point (non-fatal):", err.message);
  }
}

// MAIN CHAT -> { system, messages }
async function buildMainContext(userId, sessionId) {
  const [memory, profile] = await Promise.all([
    ConversationMemory.findOne({ userId, chatSessionId: sessionId }).lean(),
    StudentProfile.findOne({ userId }).lean(),
  ]);

  // Bug #1 & Issue #7: Fetch ALL unsummarized non-error main messages (not capped at WINDOW_SIZE)
  const query = {
    userId,
    chatSessionId: sessionId,
    chatType: "main",
    isError: { $ne: true },
  };
  if (memory && memory.summarizedUpTo) {
    query.timestamp = { $gt: memory.summarizedUpTo };
  }

  const recent = (
    await Message.find(query)
      .sort({ timestamp: -1 })
      .limit(MAX_UNSUMMARIZED_FETCH)
      .select("_id role content timestamp")
      .lean()
  ).reverse();

  const assistantIds = recent
    .filter((m) => m.role === "assistant")
    .map((m) => m._id);

  const lastIdx = recent.length - 1;
  let turns = recent.map((m, i) =>
    toTurn(m.role, i >= lastIdx - 1 ? m.content : clip(m.content, OLD_MSG_CHAR_CAP))
  );
  turns = trimToBudget(normalizeTurns(turns), MAX_PROMPT_TOKENS);

  // Improvement C: Order system prompt from most stable to most dynamic for prefix caching
  //   1. Static BASE_SYSTEM
  //   2. Cross-session StudentProfile (updates only on compaction)
  //   3. Session rolling summary (updates only every ~6 turns)
  //   4. Tracked confusion points + active window sideDigest (dynamic tail)
  const systemBlocks = [BASE_SYSTEM];

  const profileBlock = formatStudentProfile(profile);
  if (profileBlock) systemBlocks.push(profileBlock);

  if (memory && memory.summary) {
    systemBlocks.push(`Summary of earlier conversation:\n${memory.summary}`);
  }

  const confusionBlock = formatConfusionPoints(memory?.confusionPoints);
  if (confusionBlock) systemBlocks.push(confusionBlock);

  const digest = await sideDigest(userId, sessionId, assistantIds);
  if (digest) {
    systemBlocks.push(
      `Recent side-chat clarifications (already answered on the side):\n${digest}`
    );
  }

  return { system: systemBlocks.join("\n\n"), messages: turns };
}

function parseCompactionOutput(rawText) {
  if (!rawText) return { summary: "" };
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  if (cleaned.startsWith("{")) {
    try {
      const parsed = JSON.parse(cleaned);
      if (typeof parsed.summary === "string" && parsed.summary.trim()) {
        return {
          summary: parsed.summary.trim(),
          profile: parsed.profile && typeof parsed.profile === "object" ? parsed.profile : null,
        };
      }
    } catch (_) {
      // Fall through to plain-text fallback
    }
  }
  return { summary: rawText.trim(), profile: null };
}

// Fold old messages + linked side Q&As into rolling summary & update StudentProfile.
// Runs in background after replying.
async function compactMainContext(userId, sessionId) {
  const lockKey = `${userId}:${sessionId}`;
  if (compactingSessions.has(lockKey)) return false;
  compactingSessions.add(lockKey);

  try {
    const [memory, existingProfile] = await Promise.all([
      ConversationMemory.findOne({ userId, chatSessionId: sessionId }),
      StudentProfile.findOne({ userId }).lean(),
    ]);

    const q = {
      userId,
      chatSessionId: sessionId,
      chatType: "main",
      isError: { $ne: true },
    };
    if (memory && memory.summarizedUpTo) {
      q.timestamp = { $gt: memory.summarizedUpTo };
    }

    const pending = await Message.find(q)
      .sort({ timestamp: 1 })
      .select("_id role content timestamp")
      .lean();

    if (pending.length < WINDOW_SIZE + COMPACT_THRESHOLD) return false;

    const toFold = pending.slice(0, pending.length - WINDOW_SIZE);
    const foldedIds = toFold.map((m) => m._id);

    // Bug #5: Fetch side-chat Q&As linked to the messages being folded so doubts are never lost
    const sideMsgs = await Message.find({
      userId,
      mainThreadId: sessionId,
      chatType: "side",
      isError: { $ne: true },
      linkedToMessageId: { $in: foldedIds },
    })
      .sort({ timestamp: 1 })
      .select("_id chatSessionId role content selectedText parentMessageId linkedToMessageId timestamp")
      .lean();

    const sidePairs = pairSideQAs(sideMsgs);
    const sideByMainId = new Map();
    for (const pair of sidePairs) {
      const key = String(pair.linkedToMessageId);
      if (!sideByMainId.has(key)) sideByMainId.set(key, []);
      sideByMainId.get(key).push(pair);
    }

    const transcriptLines = [];
    for (const m of toFold) {
      transcriptLines.push(
        `${m.role === "user" ? "Student" : "Tutor"}: ${clip(m.content, 2400)}`
      );
      const linkedClarifications = sideByMainId.get(String(m._id));
      if (linkedClarifications?.length) {
        for (const c of linkedClarifications) {
          transcriptLines.push(
            `  [Side-chat doubt on "${clip(
              c.selectedText.replace(/\s+/g, " "),
              100
            )}"] Student was confused and asked: "${clip(
              c.question.replace(/\s+/g, " "),
              200
            )}" -> Clarified as: "${clip(c.answer.replace(/\s+/g, " "), 300)}"`
          );
        }
      }
    }

    const currentProfileJson = existingProfile
      ? JSON.stringify({
          level: existingProfile.level || "",
          subjects: existingProfile.subjects || [],
          preferredStyle: existingProfile.preferredStyle || "",
          weakAreas: existingProfile.weakAreas || [],
          masteredTopics: existingProfile.masteredTopics || [],
        })
      : "(none)";

    const prompt = `Update the running session memory and cross-session learner profile for a tutoring chat.
Return a valid JSON object with two keys:
1. "summary": string under 300 words. Preserve: student goals & level, topics covered, key facts/definitions/formulas, side-chat doubts the student was confused about and how they were clarified ("Student was confused about X; clarified as Y"), open questions, and preferences. Drop pleasantries.
2. "profile": compact object (~120 tokens max) merging new observations into the existing learner profile:
   {
     "level": "string (grade/degree/skill level if inferred, else keep existing)",
     "subjects": ["up to 6 subjects studied"],
     "preferredStyle": "short phrase on preferred explanation style/language, e.g. 'likes step-by-step code examples'",
     "weakAreas": ["up to 5 concepts the student struggled with or asked side-chat doubts on"],
     "masteredTopics": ["up to 6 concepts the student understood well"]
   }

Existing session memory:
${(memory && memory.summary) || "(none)"}

Existing learner profile:
${currentProfileJson}

New conversation & side-chat clarifications to fold in:
${transcriptLines.join("\n")}

Return ONLY the JSON object.`;

    // Bug #2, Improvement A & E: Disable thinking (thinkingBudget: 0) and route to flash-lite
    const resp = await geminiService.callGeminiAPI(
      [{ role: "user", parts: [{ text: prompt }] }],
      {
        temperature: 0.2,
        maxOutputTokens: 900,
        responseMimeType: "application/json",
        thinkingConfig: { thinkingBudget: 0 },
      },
      {
        model: geminiService.LITE_MODEL,
        fallbackModel: geminiService.MAIN_MODEL,
        route: "compaction",
      }
    );

    const rawText = geminiService.extractGeminiText(resp);
    const { summary, profile } = parseCompactionOutput(rawText);
    if (!summary) return false;

    const lastFoldedTimestamp = toFold[toFold.length - 1].timestamp;
    await ConversationMemory.findOneAndUpdate(
      { userId, chatSessionId: sessionId },
      {
        $set: {
          summary,
          summarizedUpTo: lastFoldedTimestamp,
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );

    if (profile) {
      const cleanArr = (arr, limit, itemMax = 60) =>
        Array.isArray(arr)
          ? arr
              .filter((x) => typeof x === "string" && x.trim())
              .map((x) => clip(x.trim(), itemMax))
              .slice(0, limit)
          : undefined;

      const profileUpdate = { updatedAt: new Date() };
      if (typeof profile.level === "string" && profile.level.trim()) {
        profileUpdate.level = clip(profile.level.trim(), 80);
      }
      if (typeof profile.preferredStyle === "string" && profile.preferredStyle.trim()) {
        profileUpdate.preferredStyle = clip(profile.preferredStyle.trim(), 140);
      }
      const subjects = cleanArr(profile.subjects, 6);
      if (subjects) profileUpdate.subjects = subjects;
      const weakAreas = cleanArr(profile.weakAreas, 5);
      if (weakAreas) profileUpdate.weakAreas = weakAreas;
      const masteredTopics = cleanArr(profile.masteredTopics, 6);
      if (masteredTopics) profileUpdate.masteredTopics = masteredTopics;

      await StudentProfile.findOneAndUpdate(
        { userId },
        { $set: profileUpdate },
        { upsert: true }
      );
    }

    return true;
  } catch (e) {
    console.error("Context compaction failed (non-fatal):", e.message);
    return false;
  } finally {
    compactingSessions.delete(lockKey);
  }
}

// SIDE CHAT -> { system, messages }
async function buildSideContext({
  userId,
  mainThreadId,
  linkedMessage,
  selectedText,
  sideThreadMessages,
  userQuery,
}) {
  const [memory, profile, trigger, nearbyAfter] = await Promise.all([
    ConversationMemory.findOne({ userId, chatSessionId: mainThreadId }).lean(),
    StudentProfile.findOne({ userId }).lean(),
    // User question that produced the linked answer
    Message.findOne({
      userId,
      chatSessionId: mainThreadId,
      chatType: "main",
      role: "user",
      isError: { $ne: true },
      timestamp: { $lt: linkedMessage.timestamp },
    })
      .sort({ timestamp: -1 })
      .select("content")
      .lean(),
    // Improvement L: Include nearby main message(s) right after the linked answer
    Message.find({
      userId,
      chatSessionId: mainThreadId,
      chatType: "main",
      isError: { $ne: true },
      timestamp: { $gt: linkedMessage.timestamp },
    })
      .sort({ timestamp: 1 })
      .limit(2)
      .select("role content")
      .lean(),
  ]);

  // Prefix-cache-friendly ordering: static persona -> learner profile -> session summary -> linked context
  const systemBlocks = [BASE_SYSTEM + SIDE_ROLE_ADDENDUM];

  const profileBlock = formatStudentProfile(profile);
  if (profileBlock) systemBlocks.push(profileBlock);

  if (memory && memory.summary) {
    systemBlocks.push(
      `Background (earlier conversation):\n${clip(memory.summary, SIDE_SUMMARY_CHAR_CAP)}`
    );
  }
  if (trigger) {
    systemBlocks.push(`Original student question:\n${clip(trigger.content, 500)}`);
  }
  systemBlocks.push(
    `Relevant excerpt of your earlier answer:\n${excerptAround(
      linkedMessage.content,
      selectedText
    )}`
  );

  if (nearbyAfter && nearbyAfter.length > 0) {
    const nextFormatted = nearbyAfter
      .map(
        (m) =>
          `${m.role === "user" ? "Student" : "Tutor"}: ${clip(
            m.content,
            NEARBY_MAIN_CHAR_CAP
          )}`
      )
      .join("\n");
    systemBlocks.push(
      `Subsequent main-chat exchange right after that answer (avoid repeating if already explained):\n${nextFormatted}`
    );
  }

  const nonErrorSide = (sideThreadMessages || []).filter((m) => !m.isError);
  const turns = nonErrorSide
    .slice(-SIDE_WINDOW_SIZE)
    .map((m, i, arr) =>
      toTurn(m.role, i >= arr.length - 2 ? m.content : clip(m.content, OLD_MSG_CHAR_CAP))
    );

  // Highlighted text is sent on the first turn of the side thread; afterwards it is in history/system.
  const q =
    nonErrorSide.length === 0
      ? `About this part: "${selectedText}"\n\n${userQuery}`
      : userQuery;
  turns.push(toTurn("user", q));

  return {
    system: systemBlocks.join("\n\n"),
    messages: trimToBudget(normalizeTurns(turns), MAX_PROMPT_TOKENS),
  };
}

function getRouteModelConfig(route = "main") {
  if (route === "side") {
    return {
      geminiModel: geminiService.LITE_MODEL,
      thinkingBudget: 0,
      azureMaxTokens: 1200,
      routeName: "side-chat",
    };
  }
  if (route === "followup") {
    return {
      geminiModel: geminiService.MAIN_MODEL,
      thinkingBudget: 512,
      azureMaxTokens: 2000,
      routeName: "followup-chat",
    };
  }
  return {
    geminiModel: geminiService.MAIN_MODEL,
    thinkingBudget: MAIN_THINKING_BUDGET,
    azureMaxTokens: 2500,
    routeName: "main-chat",
  };
}

// Provider-agnostic non-streaming call
async function callModel(aiModel, { system, messages }, options = {}) {
  const cfg = getRouteModelConfig(options.route);
  if (aiModel === "azure-openai") {
    const r = await azureOpenAIService.callAzureOpenAI(
      [{ role: "system", parts: [{ text: system }] }, ...messages],
      { maxTokens: cfg.azureMaxTokens, route: cfg.routeName }
    );
    return r.candidates?.[0]?.content?.parts?.[0]?.text || "";
  }
  const r = await geminiService.callGeminiAPI(
    messages,
    {
      temperature: 0.7,
      systemInstruction: system,
      thinkingConfig: { thinkingBudget: cfg.thinkingBudget },
    },
    {
      model: cfg.geminiModel,
      fallbackModel: geminiService.MAIN_MODEL,
      route: cfg.routeName,
    }
  );
  return geminiService.extractGeminiText(r);
}

// Provider-agnostic streaming call (Improvement D)
async function* streamModel(aiModel, { system, messages }, options = {}) {
  const cfg = getRouteModelConfig(options.route);
  if (aiModel === "azure-openai") {
    yield* azureOpenAIService.streamAzureOpenAI(
      [{ role: "system", parts: [{ text: system }] }, ...messages],
      {
        maxTokens: cfg.azureMaxTokens,
        route: `${cfg.routeName}-stream`,
        signal: options.signal,
      }
    );
    return;
  }
  yield* geminiService.streamGeminiAPI(
    messages,
    {
      temperature: 0.7,
      systemInstruction: system,
      thinkingConfig: { thinkingBudget: cfg.thinkingBudget },
    },
    {
      model: cfg.geminiModel,
      fallbackModel: geminiService.MAIN_MODEL,
      route: `${cfg.routeName}-stream`,
      signal: options.signal,
    }
  );
}

module.exports = {
  WINDOW_SIZE,
  COMPACT_THRESHOLD,
  buildMainContext,
  compactMainContext,
  buildSideContext,
  callModel,
  streamModel,
  recordConfusionPoint,
  pairSideQAs,
  excerptAround,
  findSelectionSpan,
  normalizeTurns,
  trimToBudget,
  clip,
  estimateTokens,
};
