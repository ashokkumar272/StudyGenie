// Handles all chat route logic
const crypto = require("crypto");
const mongoose = require("mongoose");
require("dotenv").config();

const Message = require("../models/message");
const Summary = require("../models/summary");
const ConversationMemory = require("../models/conversationMemory");
const StudentProfile = require("../models/studentProfile");
const chatUtils = require("./chatUtils");
const geminiService = require("./geminiService");
const azureOpenAIService = require("./azureOpenAIService");
const contextBuilder = require("./contextBuilder");

const VALID_MODELS = ["gemini", "azure-openai"];

function wantsSSE(req) {
  return (
    req.body?.stream === true ||
    req.query?.stream === "1" ||
    String(req.headers?.accept || "").includes("text/event-stream")
  );
}

function initSSE(res) {
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") {
    res.flushHeaders();
  }
}

function sendSSE(res, event, payload) {
  if (res.writableEnded) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
}

// POST /api/chat
async function sendMessage(req, res) {
  const streamMode = wantsSSE(req);
  const { content, chatSessionId, aiModel = "gemini" } = req.body || {};
  const userId = req.user.id;

  if (!content || content.trim() === "") {
    return res.status(400).json({ message: "Message content is required" });
  }
  if (!VALID_MODELS.includes(aiModel)) {
    return res.status(400).json({ message: "Invalid AI model selected" });
  }

  const sessionId = chatSessionId || Date.now().toString();

  if (streamMode) {
    initSSE(res);
    const abortController = new AbortController();
    res.on("close", () => {
      if (!res.writableEnded) abortController.abort();
    });

    let fullText = "";
    try {
      const userMessage = new Message({
        userId,
        chatSessionId: sessionId,
        role: "user",
        content,
        chatType: "main",
        aiModel: null,
      });
      await userMessage.save();
      await chatUtils.invalidateCachedSummary(userId, sessionId);

      sendSSE(res, "meta", {
        chatSessionId: sessionId,
        userMessageId: userMessage._id,
        aiModel,
      });

      const ctx = await contextBuilder.buildMainContext(userId, sessionId);
      for await (const chunk of contextBuilder.streamModel(aiModel, ctx, {
        route: "main",
        signal: abortController.signal,
      })) {
        if (abortController.signal.aborted) break;
        if (chunk?.text) {
          fullText += chunk.text;
          sendSSE(res, "chunk", { text: chunk.text });
        }
      }

      const wasAborted = abortController.signal.aborted;
      // Persist assistant message if generation completed or partial text was already shown
      if (!wasAborted || fullText.trim().length > 0) {
        const isFallbackEmpty = !wasAborted && !fullText.trim();
        const savedContent = isFallbackEmpty
          ? "Sorry, I could not generate a response. Please try again."
          : fullText;

        const assistantMessage = new Message({
          userId,
          chatSessionId: sessionId,
          role: "assistant",
          content: savedContent,
          chatType: "main",
          aiModel,
          isError: isFallbackEmpty,
        });
        await assistantMessage.save();
        await chatUtils.invalidateCachedSummary(userId, sessionId);
        if (!isFallbackEmpty) {
          contextBuilder.compactMainContext(userId, sessionId);
        }

        if (!wasAborted) {
          sendSSE(res, "done", {
            message: savedContent,
            messageId: assistantMessage._id,
            chatSessionId: sessionId,
            userMessageId: userMessage._id,
            aiModel,
            isError: isFallbackEmpty,
          });
        }
      }
      if (!res.writableEnded) res.end();
      return;
    } catch (error) {
      if (abortController.signal.aborted) {
        if (fullText.trim().length > 0) {
          await Message.create({
            userId,
            chatSessionId: sessionId,
            role: "assistant",
            content: fullText,
            chatType: "main",
            aiModel,
            isError: false,
          }).catch(() => {});
        }
        if (!res.writableEnded) res.end();
        return;
      }
      console.error("Chat stream error:", error.message);
      try {
        const errorMessage = await Message.create({
          userId,
          chatSessionId: sessionId,
          role: "assistant",
          content:
            "Sorry, I encountered an error processing your request. Please try again.",
          chatType: "main",
          aiModel,
          isError: true, // Issue #7: mark as error so it is excluded from context
        });
        sendSSE(res, "error", {
          message: errorMessage.content,
          messageId: errorMessage._id,
          chatSessionId: sessionId,
          aiModel,
          isError: true,
        });
      } catch (fallbackErr) {
        sendSSE(res, "error", {
          message: "Error processing your request",
          isError: true,
        });
      }
      if (!res.writableEnded) res.end();
      return;
    }
  }

  // Standard JSON response path
  try {
    const userMessage = new Message({
      userId,
      chatSessionId: sessionId,
      role: "user",
      content,
      chatType: "main",
      aiModel: null,
    });
    await userMessage.save();
    await chatUtils.invalidateCachedSummary(userId, sessionId);

    const ctx = await contextBuilder.buildMainContext(userId, sessionId);
    const assistantResponse = await contextBuilder.callModel(aiModel, ctx, {
      route: "main",
    });

    const isEmpty = !assistantResponse || !assistantResponse.trim();
    const finalContent = isEmpty
      ? "Sorry, I could not generate a response. Please try again."
      : assistantResponse;

    const assistantMessage = new Message({
      userId,
      chatSessionId: sessionId,
      role: "assistant",
      content: finalContent,
      chatType: "main",
      aiModel,
      isError: isEmpty, // Issue #7
    });
    await assistantMessage.save();
    await chatUtils.invalidateCachedSummary(userId, sessionId);
    if (!isEmpty) {
      contextBuilder.compactMainContext(userId, sessionId); // background, not awaited
    }

    res.json({
      message: finalContent,
      messageId: assistantMessage._id,
      chatSessionId: sessionId,
      aiModel,
      isError: isEmpty,
    });
  } catch (error) {
    console.error("Chat error:", error.message);
    if (error.response) console.error("AI API error:", error.response.data);
    try {
      const errorMessage = new Message({
        userId,
        chatSessionId: sessionId,
        role: "assistant",
        content:
          "Sorry, I encountered an error processing your request. Please try again.",
        chatType: "main",
        aiModel,
        isError: true, // Issue #7: prevent error replies from entering future prompts
      });
      await errorMessage.save();
      res.json({
        message: errorMessage.content,
        messageId: errorMessage._id,
        chatSessionId: errorMessage.chatSessionId,
        aiModel: errorMessage.aiModel,
        isError: true,
      });
    } catch (fallbackError) {
      console.error("Fallback error response failed:", fallbackError);
      res.status(500).json({ message: "Error processing your request" });
    }
  }
}

// GET /api/chat/history
async function getHistory(req, res) {
  try {
    const userId = req.user.id;
    const messages = await Message.find({ userId, chatType: "main" }).sort({
      timestamp: 1,
    });
    res.json(messages);
  } catch (error) {
    console.error("Get history error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
}

// GET /api/chat/sessions
async function getSessions(req, res) {
  try {
    const userId = req.user.id;
    const sessions = await Message.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          chatType: "main",
        },
      },
      { $sort: { timestamp: 1 } },
      {
        $group: {
          _id: "$chatSessionId",
          firstMessage: { $first: "$content" },
          lastMessageTime: { $last: "$timestamp" },
          messageCount: { $sum: 1 },
        },
      },
      { $sort: { lastMessageTime: -1 } },
    ]);
    res.json(sessions);
  } catch (error) {
    console.error("Get sessions error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
}

// GET /api/chat/session/:sessionId
async function getSessionMessages(req, res) {
  try {
    const userId = req.user.id;
    const { sessionId } = req.params;
    const messages = await Message.find({
      userId,
      chatSessionId: sessionId,
      chatType: "main",
    }).sort({ timestamp: 1 });
    res.json(messages);
  } catch (error) {
    console.error("Get session messages error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
}

// DELETE /api/chat/history (Issue #9: also delete ConversationMemory, Summary, and StudentProfile)
async function clearHistory(req, res) {
  try {
    const userId = req.user.id;
    await Promise.all([
      Message.deleteMany({ userId }),
      ConversationMemory.deleteMany({ userId }),
      Summary.deleteMany({ userId }),
      StudentProfile.deleteMany({ userId }),
    ]);
    res.json({ message: "Chat history cleared successfully" });
  } catch (error) {
    console.error("Clear history error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
}

// DELETE /api/chat/session/:sessionId (Issue #9: also delete side messages, ConversationMemory, and Summary)
async function deleteSession(req, res) {
  try {
    const userId = req.user.id;
    const { sessionId } = req.params;
    await Promise.all([
      Message.deleteMany({
        userId,
        $or: [{ chatSessionId: sessionId }, { mainThreadId: sessionId }],
      }),
      ConversationMemory.deleteMany({ userId, chatSessionId: sessionId }),
      Summary.deleteMany({ userId, chatSessionId: sessionId }),
    ]);
    res.json({ message: "Chat session deleted successfully" });
  } catch (error) {
    console.error("Delete session error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
}

// POST /api/chat/followup (Improvement F: store linkedToMessageId instead of duplicating fullAssistantMessage)
async function followup(req, res) {
  try {
    const {
      selectedText,
      originalAssistantMessage,
      linkedToMessageId,
      messageId,
      userFollowupQuestion,
      chatSessionId,
      aiModel = "gemini",
    } = req.body;
    const userId = req.user.id;
    const targetMsgId = linkedToMessageId || messageId || null;

    if (
      !selectedText ||
      !userFollowupQuestion ||
      (!targetMsgId && !originalAssistantMessage)
    ) {
      return res
        .status(400)
        .json({ message: "Missing required information for follow-up" });
    }
    if (!VALID_MODELS.includes(aiModel)) {
      return res.status(400).json({ message: "Invalid AI model selected" });
    }

    let resolvedLinkedId = null;
    if (targetMsgId) {
      if (!mongoose.Types.ObjectId.isValid(targetMsgId)) {
        return res.status(400).json({ message: "Invalid linked message ID" });
      }
      const ownedMsg = await Message.findOne({ _id: targetMsgId, userId })
        .select("_id")
        .lean();
      if (!ownedMsg) {
        return res.status(404).json({ message: "Original message not found" });
      }
      resolvedLinkedId = ownedMsg._id;
    }

    const ctx = await contextBuilder.buildMainContext(userId, chatSessionId);
    ctx.messages.push({
      role: "user",
      parts: [
        {
          text: `Regarding this part of your previous response: "${selectedText}", ${userFollowupQuestion}`,
        },
      ],
    });
    const assistantResponse = await contextBuilder.callModel(aiModel, ctx, {
      route: "followup",
    });
    const isEmpty = !assistantResponse || !assistantResponse.trim();
    const finalContent = isEmpty
      ? "Sorry, I could not generate a response. Please try again."
      : assistantResponse;

    const userMessage = new Message({
      userId,
      chatSessionId,
      role: "user",
      content: `Regarding: "${selectedText}" - ${userFollowupQuestion}`,
      selectedText,
      linkedToMessageId: resolvedLinkedId,
      // Improvement F: avoid duplicating fullAssistantMessage when we have the message ID
      fullAssistantMessage: resolvedLinkedId ? null : originalAssistantMessage || null,
      aiModel: null,
    });
    await userMessage.save();
    await chatUtils.invalidateCachedSummary(userId, chatSessionId);

    const assistantMessage = new Message({
      userId,
      chatSessionId,
      role: "assistant",
      content: finalContent,
      replyToMessageId: userMessage._id,
      linkedToMessageId: resolvedLinkedId,
      aiModel,
      isError: isEmpty,
    });
    await assistantMessage.save();
    await chatUtils.invalidateCachedSummary(userId, chatSessionId);
    if (!isEmpty) {
      contextBuilder.compactMainContext(userId, chatSessionId);
    }

    res.json({
      message: finalContent,
      messageId: assistantMessage._id,
      chatSessionId,
      aiModel,
      isError: isEmpty,
    });
  } catch (error) {
    console.error("Follow-up error:", error.message);
    if (error.response) console.error("AI API error:", error.response.data);
    res
      .status(500)
      .json({ message: "Server error processing follow-up question" });
  }
}

// POST /api/chat/side-thread
async function sideThread(req, res) {
  const streamMode = wantsSSE(req);
  const {
    mainThreadId,
    linkedToMessageId,
    selectedText,
    userQuery,
    aiModel = "gemini",
  } = req.body || {};
  const userId = req.user.id;

  if (!mainThreadId || !linkedToMessageId || !selectedText || !userQuery) {
    return res
      .status(400)
      .json({ message: "Missing required information for side thread" });
  }
  if (!VALID_MODELS.includes(aiModel)) {
    return res.status(400).json({ message: "Invalid AI model selected" });
  }

  // Issue #8: Security fix - validate ObjectId & verify linked message belongs to req.user.id
  if (!mongoose.Types.ObjectId.isValid(linkedToMessageId)) {
    return res.status(400).json({ message: "Invalid linked message ID" });
  }
  const linkedMessage = await Message.findOne({
    _id: linkedToMessageId,
    userId,
  });
  if (!linkedMessage) {
    return res.status(404).json({ message: "Linked message not found" });
  }

  if (streamMode) {
    initSSE(res);
    const abortController = new AbortController();
    res.on("close", () => {
      if (!res.writableEnded) abortController.abort();
    });

    let fullText = "";
    let sideThreadId = null;
    try {
      const sideThreadMessages = await Message.find({
        userId,
        mainThreadId,
        linkedToMessageId,
        chatType: "side",
        selectedText,
      }).sort({ timestamp: 1 });

      const selectedTextHash = chatUtils.simpleHash(selectedText);
      sideThreadId =
        sideThreadMessages.length > 0
          ? sideThreadMessages[0].chatSessionId
          : `side_${linkedToMessageId}_${selectedTextHash}_${Date.now()}`;

      const userMessage = new Message({
        userId,
        chatSessionId: sideThreadId,
        role: "user",
        content: userQuery,
        chatType: "side",
        mainThreadId,
        linkedToMessageId,
        selectedText,
        aiModel: null,
      });
      await userMessage.save();
      await chatUtils.invalidateCachedSummary(userId, mainThreadId);

      sendSSE(res, "meta", {
        sideThreadId,
        userMessageId: userMessage._id,
        aiModel,
      });

      const ctx = await contextBuilder.buildSideContext({
        userId,
        mainThreadId,
        linkedMessage,
        selectedText,
        sideThreadMessages,
        userQuery,
      });

      for await (const chunk of contextBuilder.streamModel(aiModel, ctx, {
        route: "side",
        signal: abortController.signal,
      })) {
        if (abortController.signal.aborted) break;
        if (chunk?.text) {
          fullText += chunk.text;
          sendSSE(res, "chunk", { text: chunk.text });
        }
      }

      const wasAborted = abortController.signal.aborted;
      if (!wasAborted || fullText.trim().length > 0) {
        const isEmpty = !wasAborted && !fullText.trim();
        const savedContent = isEmpty
          ? "Sorry, I could not generate a response. Please try again."
          : fullText;

        const assistantMessage = new Message({
          userId,
          chatSessionId: sideThreadId,
          role: "assistant",
          content: savedContent,
          chatType: "side",
          mainThreadId,
          linkedToMessageId,
          selectedText,
          parentMessageId: userMessage._id,
          aiModel,
          isError: isEmpty,
        });
        await assistantMessage.save();
        await chatUtils.invalidateCachedSummary(userId, mainThreadId);

        if (!isEmpty) {
          contextBuilder.recordConfusionPoint({
            userId,
            mainThreadId,
            linkedToMessageId,
            selectedText,
            question: userQuery,
            clarification: savedContent,
          });
        }

        if (!wasAborted) {
          sendSSE(res, "done", {
            message: savedContent,
            messageId: assistantMessage._id,
            sideThreadId,
            userMessageId: userMessage._id,
            aiModel,
            isError: isEmpty,
          });
        }
      }

      if (!res.writableEnded) res.end();
      return;
    } catch (error) {
      if (abortController.signal.aborted) {
        if (!res.writableEnded) res.end();
        return;
      }
      console.error("Side thread stream error:", error.message);
      sendSSE(res, "error", {
        message: "Server error processing side thread",
        sideThreadId,
        isError: true,
      });
      if (!res.writableEnded) res.end();
      return;
    }
  }

  // Standard JSON response path
  try {
    const sideThreadMessages = await Message.find({
      userId,
      mainThreadId,
      linkedToMessageId,
      chatType: "side",
      selectedText,
    }).sort({ timestamp: 1 });

    const selectedTextHash = chatUtils.simpleHash(selectedText);
    const sideThreadId =
      sideThreadMessages.length > 0
        ? sideThreadMessages[0].chatSessionId
        : `side_${linkedToMessageId}_${selectedTextHash}_${Date.now()}`;

    const userMessage = new Message({
      userId,
      chatSessionId: sideThreadId,
      role: "user",
      content: userQuery,
      chatType: "side",
      mainThreadId,
      linkedToMessageId,
      selectedText,
      aiModel: null,
    });
    await userMessage.save();
    await chatUtils.invalidateCachedSummary(userId, mainThreadId);

    const ctx = await contextBuilder.buildSideContext({
      userId,
      mainThreadId,
      linkedMessage,
      selectedText,
      sideThreadMessages,
      userQuery,
    });
    const assistantResponse = await contextBuilder.callModel(aiModel, ctx, {
      route: "side",
    });
    const isEmpty = !assistantResponse || !assistantResponse.trim();
    const finalContent = isEmpty
      ? "Sorry, I could not generate a response. Please try again."
      : assistantResponse;

    const assistantMessage = new Message({
      userId,
      chatSessionId: sideThreadId,
      role: "assistant",
      content: finalContent,
      chatType: "side",
      mainThreadId,
      linkedToMessageId,
      selectedText,
      parentMessageId: userMessage._id,
      aiModel,
      isError: isEmpty,
    });
    await assistantMessage.save();
    await chatUtils.invalidateCachedSummary(userId, mainThreadId);

    // Improvement I: Track confusion point from side-chat doubt
    if (!isEmpty) {
      contextBuilder.recordConfusionPoint({
        userId,
        mainThreadId,
        linkedToMessageId,
        selectedText,
        question: userQuery,
        clarification: finalContent,
      });
    }

    res.json({
      message: finalContent,
      messageId: assistantMessage._id,
      sideThreadId,
      userMessageId: userMessage._id,
      aiModel,
      isError: isEmpty,
    });
  } catch (error) {
    console.error("Side thread error:", error.message);
    if (error.response) console.error("AI API error:", error.response.data);
    res.status(500).json({ message: "Server error processing side thread" });
  }
}

// GET /api/chat/side-thread/:mainThreadId/:linkedToMessageId/:selectedTextHash?
async function getSideThread(req, res) {
  try {
    const userId = req.user.id;
    const { mainThreadId, linkedToMessageId, selectedTextHash } = req.params;
    const query = { userId, mainThreadId, linkedToMessageId, chatType: "side" };
    if (selectedTextHash && selectedTextHash !== "undefined") {
      const allSideMessages = await Message.find(query);
      const filteredMessages = allSideMessages.filter((msg) => {
        if (!msg.selectedText) return false;
        const hash = chatUtils.simpleHash(msg.selectedText);
        return hash === selectedTextHash;
      });
      return res.json(
        filteredMessages.sort(
          (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
        )
      );
    }
    const sideMessages = await Message.find(query).sort({ timestamp: 1 });
    res.json(sideMessages);
  } catch (error) {
    console.error("Get side thread error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
}

// GET /api/chat/side-thread-selections/:mainThreadId/:linkedToMessageId
async function getSideThreadSelections(req, res) {
  try {
    const userId = req.user.id;
    const { mainThreadId, linkedToMessageId } = req.params;
    const sideMessages = await Message.find({
      userId,
      mainThreadId,
      linkedToMessageId,
      chatType: "side",
      selectedText: { $nin: [null, ""] },
    })
      .select("selectedText chatSessionId timestamp")
      .sort({ timestamp: 1 });
    const uniqueSelections = {};
    sideMessages.forEach((msg) => {
      if (!uniqueSelections[msg.selectedText]) {
        const hash = chatUtils.simpleHash(msg.selectedText);
        uniqueSelections[msg.selectedText] = {
          selectedText: msg.selectedText,
          selectedTextHash: hash,
          sideThreadId: msg.chatSessionId,
          firstMessageTime: msg.timestamp,
        };
      }
    });
    res.json(Object.values(uniqueSelections));
  } catch (error) {
    console.error("Get side thread selections error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
}

// GET /api/chat/side-threads/:mainThreadId
async function getAllSideThreads(req, res) {
  try {
    const userId = req.user.id;
    const { mainThreadId } = req.params;
    const sideThreads = await Message.distinct("linkedToMessageId", {
      userId,
      mainThreadId,
      chatType: "side",
      linkedToMessageId: { $ne: null },
    });
    res.json(sideThreads);
  } catch (error) {
    console.error("Get side threads error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
}

// GET /api/chat/summary/:sessionId
// Improvement K: Build study summary from rolling ConversationMemory + side-chat Q&As + recent unsummarized messages
async function getSummary(req, res) {
  try {
    const userId = req.user.id;
    const { sessionId } = req.params;

    const [mainMessages, sideMessages, memory] = await Promise.all([
      Message.find({
        userId,
        chatSessionId: sessionId,
        chatType: "main",
        isError: { $ne: true },
      }).sort({ timestamp: 1 }),
      Message.find({
        userId,
        mainThreadId: sessionId,
        chatType: "side",
        isError: { $ne: true },
      }).sort({ timestamp: 1 }),
      ConversationMemory.findOne({ userId, chatSessionId: sessionId }).lean(),
    ]);

    if (mainMessages.length === 0 && sideMessages.length === 0) {
      return res
        .status(404)
        .json({ message: "No messages found for this session" });
    }

    const allMessages = [...mainMessages, ...sideMessages];
    const latestMessageTimestamp = allMessages.reduce(
      (latest, msg) =>
        new Date(msg.timestamp) > new Date(latest) ? msg.timestamp : latest,
      allMessages[0].timestamp
    );

    const contentForHash = allMessages
      .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
      .map((msg) => `${msg.role}:${msg.content}:${msg.chatType}`)
      .join("|");
    const contentHash = crypto
      .createHash("sha256")
      .update(contentForHash)
      .digest("hex");

    const existingSummary = await Summary.findOne({
      userId,
      chatSessionId: sessionId,
    });
    if (
      existingSummary &&
      existingSummary.contentHash === contentHash &&
      new Date(existingSummary.lastMessageTimestamp) >=
        new Date(latestMessageTimestamp)
    ) {
      return res.json({
        sessionId,
        summary: existingSummary.summary,
        totalMainMessages: existingSummary.totalMainMessages,
        totalSideMessages: existingSummary.totalSideMessages,
        mainThreadsWithSideThreads: existingSummary.mainThreadsWithSideThreads,
        generatedAt: existingSummary.generatedAt.toISOString(),
        rawConversation: existingSummary.rawConversation,
        cached: true,
      });
    }

    // Build full rawConversation for archival/collapsible viewer while keeping LLM input compact
    const sideThreadsMap = new Map();
    const unlinkedSideMessages = [];
    const mainMessageIds = new Set(mainMessages.map((m) => m._id.toString()));
    for (const sideMessage of sideMessages) {
      const key = sideMessage.linkedToMessageId
        ? sideMessage.linkedToMessageId.toString()
        : null;
      if (key && mainMessageIds.has(key)) {
        if (!sideThreadsMap.has(key)) sideThreadsMap.set(key, []);
        sideThreadsMap.get(key).push(sideMessage);
      } else {
        unlinkedSideMessages.push(sideMessage);
      }
    }

    const formatSideMessage = (sideMessage) => {
      const selectedSnippet = sideMessage.selectedText
        ? ` (on "${sideMessage.selectedText
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 140)}")`
        : "";
      const label = `↳ [Side Thread${selectedSnippet} - ${sideMessage.role}]`;
      return `${label}: ${sideMessage.content}`;
    };

    const rawFormattedMessages = [];
    for (const mainMessage of mainMessages) {
      rawFormattedMessages.push(
        `${mainMessage.role === "user" ? "User" : "Assistant"}: ${
          mainMessage.content
        }`
      );
      const linkedId = mainMessage._id.toString();
      if (sideThreadsMap.has(linkedId)) {
        for (const sideMessage of sideThreadsMap.get(linkedId)) {
          rawFormattedMessages.push(formatSideMessage(sideMessage));
        }
      }
    }
    for (const orphanSide of unlinkedSideMessages) {
      rawFormattedMessages.push(formatSideMessage(orphanSide));
    }
    const rawConversation = rawFormattedMessages.join("\n\n");

    // Improvement K: Construct token-efficient summarizer input using rolling memory + side Q&As + only unsummarized messages
    const pairedSides = contextBuilder.pairSideQAs(sideMessages);
    const sideUserQueryCount = pairedSides.length;

    const compactSections = [];
    if (memory && memory.summary && memory.summarizedUpTo) {
      compactSections.push(
        `=== Rolling Summary of Earlier Session ===\n${memory.summary}`
      );
      const recentMain = mainMessages.filter(
        (m) => new Date(m.timestamp) > new Date(memory.summarizedUpTo)
      );
      if (recentMain.length > 0) {
        const recentText = recentMain
          .map(
            (m) =>
              `${m.role === "user" ? "Student" : "Tutor"}: ${contextBuilder.clip(
                m.content,
                2500
              )}`
          )
          .join("\n\n");
        compactSections.push(`=== Recent Unsummarized Main Messages ===\n${recentText}`);
      }
    } else {
      const clippedMain = mainMessages
        .map(
          (m) =>
            `${m.role === "user" ? "Student" : "Tutor"}: ${contextBuilder.clip(
              m.content,
              3000
            )}`
        )
        .join("\n\n");
      compactSections.push(`=== Main Conversation ===\n${clippedMain}`);
    }

    if (sideUserQueryCount > 0) {
      const sideDigestBlock = pairedSides
        .map((p, idx) => {
          const sel = p.selectedText
            ? `Highlighted: "${contextBuilder.clip(
                p.selectedText.replace(/\s+/g, " ").trim(),
                140
              )}"\n`
            : "";
          return `[Side Doubt #${idx + 1}]\n${sel}Question: ${contextBuilder.clip(
            p.question,
            300
          )}\nClarification: ${contextBuilder.clip(p.answer, 600)}`;
        })
        .join("\n\n");
      compactSections.push(
        `=== Side-Chat Confusion Points & Clarifications (${sideUserQueryCount} total) ===\n${sideDigestBlock}`
      );
    }

    const compactInputToSummarizer = compactSections.join("\n\n");

    const sideThreadInstructions =
      sideUserQueryCount > 0
        ? `   - MANDATORY SIDE-CHAT REQUIREMENT: This session includes ${sideUserQueryCount} side-chat follow-up question(s). You MUST include EVERY SINGLE side-chat query and its clarification—do NOT omit them!
   - Under each topic that has related side-chat doubts, add a "#### 🔍 Side Chat Queries & Clarifications" subsection formatted as:
     - **Highlighted Text:** "[the selected text snippet, if shown]"
       **Side Chat Query:** [the student's side-chat question]
       **Clarification:** [clear, concise answer from the side chat]
     (Omit the "Highlighted Text" line only if no snippet was provided. Every one of the ${sideUserQueryCount} side-chat queries MUST appear under its relevant topic.)`
        : `   - There are no side-chat threads in this session, so do not add an empty doubts/side-chat subsection.`;

    let summary;
    let error = null;
    try {
      const summaryResponse = await geminiService.callGeminiAPI(
        [
          {
            role: "user",
            parts: [
              {
                text: `You are StudyGenie, an expert academic study assistant. Create a well-structured, revision-ready study summary from the session notes below.

Your task:
1. Start with a concise, descriptive top-level title: "# [Study Session Title]"
2. Add a "## Session Overview" section (2-3 sentences summarizing what was studied and the core learning goals).
3. Organize the material by topic using numbered headings: "### 1. [Topic Name]", "### 2. [Topic Name]", etc.
4. Under each topic:
   - Summarize key concepts, definitions, formulas, mechanisms, or comparisons using clear bullet points, **bold** key terms, and inline \`code\` where appropriate.
   - Include concise code blocks or Markdown comparison tables when they were central to the explanation.
${sideThreadInstructions}
5. Conclude with a "## Key Takeaways" section containing 3-5 high-impact revision bullet points.

Formatting rules:
- Output clean GitHub-Flavored Markdown directly (do NOT wrap the entire response in a \`\`\`markdown code fence).
- Focus on accurate, high-signal study notes while strictly preserving every side-chat query and clarification.

Session material to summarize:
${compactInputToSummarizer}`,
              },
            ],
          },
        ],
        {
          temperature: 0.3,
          maxOutputTokens: 4096,
          thinkingConfig: { thinkingBudget: 0 },
        },
        {
          model: geminiService.MAIN_MODEL,
          route: "study-summary",
        }
      );
      summary = geminiService.extractGeminiText(summaryResponse);
      if (!summary) {
        throw new Error("Empty summary returned by model");
      }
    } catch (summaryError) {
      console.error("Summary generation error:", summaryError);
      summary =
        "Summary generation temporarily unavailable. Here's the formatted conversation:";
      error = "AI summarization failed, showing raw conversation";
    }

    const summaryData = {
      userId,
      chatSessionId: sessionId,
      summary,
      totalMainMessages: mainMessages.length,
      totalSideMessages: sideMessages.length,
      mainThreadsWithSideThreads: sideThreadsMap.size,
      rawConversation,
      generatedAt: new Date(),
      lastMessageTimestamp: latestMessageTimestamp,
      contentHash,
    };

    try {
      await Summary.findOneAndUpdate(
        { userId, chatSessionId: sessionId },
        summaryData,
        { upsert: true, new: true }
      );
    } catch (saveError) {
      console.error("Error saving summary to database:", saveError);
    }

    const responseData = {
      sessionId,
      summary,
      totalMainMessages: mainMessages.length,
      totalSideMessages: sideMessages.length,
      mainThreadsWithSideThreads: sideThreadsMap.size,
      generatedAt: new Date().toISOString(),
      rawConversation,
      cached: false,
    };
    if (error) responseData.error = error;
    res.json(responseData);
  } catch (error) {
    console.error("Chat summary error:", error.message);
    res.status(500).json({ message: "Server error generating chat summary" });
  }
}

// DELETE /api/chat/summary/:sessionId
async function invalidateSummary(req, res) {
  try {
    const userId = req.user.id;
    const { sessionId } = req.params;
    await chatUtils.invalidateCachedSummary(userId, sessionId);
    res.json({ message: "Cached summary invalidated successfully" });
  } catch (error) {
    console.error("Summary invalidation error:", error.message);
    res.status(500).json({ message: "Server error invalidating summary" });
  }
}

function parseQuizJson(rawText) {
  if (!rawText) return null;
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const parsed = JSON.parse(cleaned);
  const list = Array.isArray(parsed) ? parsed : parsed?.questions;
  if (!Array.isArray(list) || list.length === 0) return null;

  const questions = list
    .map((q, idx) => {
      const options = Array.isArray(q.options)
        ? q.options.map((o) => String(o)).slice(0, 4)
        : [];
      if (!q.question || options.length < 2) return null;
      const correctIndex = Number.isInteger(q.correctIndex)
        ? Math.min(Math.max(0, q.correctIndex), options.length - 1)
        : 0;
      return {
        id: idx + 1,
        question: String(q.question).trim(),
        topic: q.topic ? String(q.topic).trim() : "",
        targetsConfusion: Boolean(q.targetsConfusion),
        options,
        correctIndex,
        explanation: q.explanation ? String(q.explanation).trim() : "",
      };
    })
    .filter(Boolean);

  if (!questions.length) return null;
  return {
    title:
      typeof parsed?.title === "string" && parsed.title.trim()
        ? parsed.title.trim()
        : "Revision Quiz",
    questions,
  };
}

// POST (or GET) /api/chat/quiz/:sessionId
// Improvement J & I: Cheap 5-MCQ quiz built from rolling summary + tracked confusion points + recent messages
async function generateQuiz(req, res) {
  try {
    const userId = req.user.id;
    const { sessionId } = req.params;
    const aiModel = VALID_MODELS.includes(req.body?.aiModel)
      ? req.body.aiModel
      : "gemini";
    const questionCount = Math.min(
      Math.max(Number(req.body?.count) || 5, 3),
      10
    );

    const [memory, cachedSummary, recentMain, sideMessages] = await Promise.all([
      ConversationMemory.findOne({ userId, chatSessionId: sessionId }).lean(),
      Summary.findOne({ userId, chatSessionId: sessionId })
        .select("summary")
        .lean(),
      Message.find({
        userId,
        chatSessionId: sessionId,
        chatType: "main",
        isError: { $ne: true },
      })
        .sort({ timestamp: -1 })
        .limit(6)
        .select("role content timestamp")
        .lean(),
      Message.find({
        userId,
        mainThreadId: sessionId,
        chatType: "side",
        isError: { $ne: true },
      })
        .sort({ timestamp: 1 })
        .select("_id chatSessionId role content selectedText parentMessageId timestamp")
        .lean(),
    ]);

    if (recentMain.length === 0 && !memory?.summary && !cachedSummary?.summary) {
      return res
        .status(404)
        .json({ message: "No study content found for this session" });
    }

    const contextBlocks = [];
    if (memory?.summary) {
      contextBlocks.push(`Session rolling summary:\n${memory.summary}`);
      const unsummarized = recentMain
        .reverse()
        .filter(
          (m) =>
            !memory.summarizedUpTo ||
            new Date(m.timestamp) > new Date(memory.summarizedUpTo)
        );
      if (unsummarized.length > 0) {
        contextBlocks.push(
          `Latest exchange:\n${unsummarized
            .map(
              (m) =>
                `${m.role === "user" ? "Student" : "Tutor"}: ${contextBuilder.clip(
                  m.content,
                  600
                )}`
            )
            .join("\n")}`
        );
      }
    } else if (cachedSummary?.summary) {
      contextBlocks.push(
        `Session summary:\n${contextBuilder.clip(cachedSummary.summary, 1800)}`
      );
    } else {
      contextBlocks.push(
        `Recent study exchange:\n${recentMain
          .reverse()
          .map(
            (m) =>
              `${m.role === "user" ? "Student" : "Tutor"}: ${contextBuilder.clip(
                m.content,
                700
              )}`
          )
          .join("\n")}`
      );
    }

    // Pull confusion points from ConversationMemory or side-chat Q&As
    let confusionItems = [];
    if (memory?.confusionPoints?.length) {
      confusionItems = memory.confusionPoints.slice(-6).map((cp) => ({
        snippet: cp.topic || cp.selectedText,
        question: cp.question,
      }));
    } else if (sideMessages.length > 0) {
      confusionItems = contextBuilder
        .pairSideQAs(sideMessages)
        .slice(-6)
        .map((p) => ({
          snippet: p.selectedText,
          question: p.question,
        }));
    }

    if (confusionItems.length > 0) {
      contextBlocks.push(
        `Concepts the student found confusing (prioritize testing these and set "targetsConfusion": true on questions covering them):\n${confusionItems
          .map(
            (c) =>
              `- On "${contextBuilder.clip(
                (c.snippet || "").replace(/\s+/g, " "),
                90
              )}": asked "${contextBuilder.clip(
                (c.question || "").replace(/\s+/g, " "),
                140
              )}"`
          )
          .join("\n")}`
      );
    }

    const prompt = `Create a ${questionCount}-question multiple-choice revision quiz based ONLY on the student's study session below.
Prioritize conceptual understanding and any confusing points the student asked doubts about.

Return ONLY valid JSON matching this schema:
{
  "title": "Short descriptive quiz title",
  "questions": [
    {
      "question": "Clear MCQ question stem",
      "topic": "Short topic tag",
      "targetsConfusion": false,
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "1-2 sentences explaining why the correct option is right and why common misconceptions fail."
    }
  ]
}

Rules:
- Exactly ${questionCount} questions, each with 4 distinct plausible options and 0-based "correctIndex" (0..3).
- Set "targetsConfusion": true when a question tests one of the student's confusing points.

Study material:
${contextBlocks.join("\n\n")}`;

    let rawQuizText = "";
    if (aiModel === "azure-openai") {
      const azureResp = await azureOpenAIService.callAzureOpenAI(
        [
          {
            role: "system",
            parts: [
              {
                text: "You are StudyGenie. Output strictly valid JSON with no markdown fences.",
              },
            ],
          },
          { role: "user", parts: [{ text: prompt }] },
        ],
        { temperature: 0.4, maxTokens: 1600, route: "quiz" }
      );
      rawQuizText = azureResp.candidates?.[0]?.content?.parts?.[0]?.text || "";
    } else {
      const geminiResp = await geminiService.callGeminiAPI(
        [{ role: "user", parts: [{ text: prompt }] }],
        {
          temperature: 0.4,
          maxOutputTokens: 1600,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 0 },
        },
        {
          model: geminiService.LITE_MODEL,
          fallbackModel: geminiService.MAIN_MODEL,
          route: "quiz",
        }
      );
      rawQuizText = geminiService.extractGeminiText(geminiResp);
    }

    const parsed = parseQuizJson(rawQuizText);
    if (!parsed) {
      return res
        .status(502)
        .json({ message: "Failed to generate a valid quiz. Please try again." });
    }

    res.json({
      sessionId,
      title: parsed.title,
      questions: parsed.questions,
      confusionTargetedCount: parsed.questions.filter((q) => q.targetsConfusion)
        .length,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Quiz generation error:", error.message);
    res.status(500).json({ message: "Server error generating quiz" });
  }
}

module.exports = {
  sendMessage,
  getHistory,
  getSessions,
  getSessionMessages,
  clearHistory,
  deleteSession,
  followup,
  sideThread,
  getSideThread,
  getSideThreadSelections,
  getAllSideThreads,
  getSummary,
  invalidateSummary,
  generateQuiz,
};
