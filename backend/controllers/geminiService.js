// Handles all Gemini API calls using the official @google/genai SDK
const { GoogleGenAI } = require("@google/genai");

const MAIN_MODEL = process.env.GEMINI_MAIN_MODEL || "gemini-2.5-flash";
const LITE_MODEL = process.env.GEMINI_LITE_MODEL || "gemini-2.5-flash-lite";

let aiClient = null;
function getClient() {
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });
  }
  return aiClient;
}

function extractGeminiText(resp) {
  if (!resp) return "";
  if (typeof resp.text === "string") return resp.text;
  const parts = resp.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";
  return parts
    .filter((p) => !p?.thought && typeof p?.text === "string")
    .map((p) => p.text)
    .join("");
}

function logGeminiUsage(route, model, usage) {
  if (!usage) return;
  const prompt = usage.promptTokenCount ?? 0;
  const output = usage.candidatesTokenCount ?? 0;
  const thoughts = usage.thoughtsTokenCount ?? 0;
  const cached = usage.cachedContentTokenCount ?? 0;
  const total = usage.totalTokenCount ?? prompt + output + thoughts;
  console.log(
    `[TokenUsage][Gemini][${route}] model=${model} prompt=${prompt} cached=${cached} output=${output} thoughts=${thoughts} total=${total}`
  );
}

function isModelNotFoundError(err) {
  const msg = String(err?.message || err || "");
  const status = err?.status || err?.code;
  return status === 404 || /not[_\s-]?found|unsupported model|does not exist/i.test(msg);
}

const callGeminiAPI = async (
  contents,
  config = { temperature: 0.7 },
  options = {}
) => {
  const {
    model = MAIN_MODEL,
    fallbackModel = MAIN_MODEL,
    route = "default",
  } = options;
  const client = getClient();

  let activeModel = model;
  let response;
  try {
    response = await client.models.generateContent({
      model: activeModel,
      contents,
      config,
    });
  } catch (err) {
    if (activeModel !== fallbackModel && isModelNotFoundError(err)) {
      console.warn(
        `[Gemini] Model "${activeModel}" unavailable, falling back to "${fallbackModel}"`
      );
      activeModel = fallbackModel;
      response = await client.models.generateContent({
        model: activeModel,
        contents,
        config,
      });
    } else {
      throw err;
    }
  }

  logGeminiUsage(route, activeModel, response?.usageMetadata);
  return response;
};

async function* streamGeminiAPI(
  contents,
  config = { temperature: 0.7 },
  options = {}
) {
  const {
    model = MAIN_MODEL,
    fallbackModel = MAIN_MODEL,
    route = "stream",
    signal,
  } = options;
  const client = getClient();

  let activeModel = model;
  let stream;
  try {
    stream = await client.models.generateContentStream({
      model: activeModel,
      contents,
      config,
    });
  } catch (err) {
    if (activeModel !== fallbackModel && isModelNotFoundError(err)) {
      console.warn(
        `[Gemini] Model "${activeModel}" unavailable for stream, falling back to "${fallbackModel}"`
      );
      activeModel = fallbackModel;
      stream = await client.models.generateContentStream({
        model: activeModel,
        contents,
        config,
      });
    } else {
      throw err;
    }
  }

  let lastUsage = null;
  for await (const chunk of stream) {
    if (signal?.aborted) break;
    if (chunk?.usageMetadata) lastUsage = chunk.usageMetadata;
    const delta = extractGeminiText(chunk);
    if (delta) yield { text: delta };
  }
  logGeminiUsage(route, activeModel, lastUsage);
}

module.exports = {
  MAIN_MODEL,
  LITE_MODEL,
  callGeminiAPI,
  streamGeminiAPI,
  extractGeminiText,
  logGeminiUsage,
};
