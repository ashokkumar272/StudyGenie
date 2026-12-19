// Handles all Azure OpenAI API calls
const { OpenAI } = require("openai");
require("dotenv").config();

const DEFAULT_MAX_TOKENS = 2500;

let openaiClient = null;
function getClient() {
  if (!openaiClient) {
    const endpoint = process.env.AZURE_OPENAI_ENDPOINT || "";
    const normalizedEndpoint = endpoint.endsWith("/") ? endpoint : `${endpoint}/`;
    openaiClient = new OpenAI({
      apiKey: process.env.AZURE_OPENAI_API_KEY || "missing-azure-key",
      baseURL: `${normalizedEndpoint}openai/deployments/${process.env.AZURE_OPENAI_DEPLOYMENT}`,
      defaultQuery: { "api-version": process.env.AZURE_OPENAI_API_VERSION },
      defaultHeaders: {
        "api-key": process.env.AZURE_OPENAI_API_KEY,
      },
    });
  }
  return openaiClient;
}

function toOpenAIMessages(messages) {
  return messages.map((msg) => ({
    role: msg.role === "model" ? "assistant" : msg.role,
    content: msg.parts?.[0]?.text ?? msg.content ?? "",
  }));
}

function logAzureUsage(route, usage) {
  if (!usage) return;
  const cached = usage.prompt_tokens_details?.cached_tokens ?? 0;
  console.log(
    `[TokenUsage][Azure][${route}] model=${
      process.env.AZURE_OPENAI_MODEL || "azure"
    } prompt=${usage.prompt_tokens ?? 0} cached=${cached} output=${
      usage.completion_tokens ?? 0
    } total=${usage.total_tokens ?? 0}`
  );
}

const callAzureOpenAI = async (messages, options = {}) => {
  try {
    const {
      temperature = 0.7,
      maxTokens = DEFAULT_MAX_TOKENS,
      topP = 1.0,
      frequencyPenalty = 0,
      presencePenalty = 0,
      route = "default",
    } = options;

    const openAIMessages = toOpenAIMessages(messages);
    const completion = await getClient().chat.completions.create({
      model: process.env.AZURE_OPENAI_MODEL,
      messages: openAIMessages,
      temperature,
      max_tokens: maxTokens,
      top_p: topP,
      frequency_penalty: frequencyPenalty,
      presence_penalty: presencePenalty,
    });

    logAzureUsage(route, completion.usage);

    return {
      candidates: [
        {
          content: {
            parts: [
              {
                text: completion.choices?.[0]?.message?.content || "",
              },
            ],
          },
        },
      ],
      usage: completion.usage,
    };
  } catch (error) {
    console.error("Azure OpenAI API Error:", error);
    throw new Error(`Azure OpenAI API Error: ${error.message}`);
  }
};

async function* streamAzureOpenAI(messages, options = {}) {
  try {
    const {
      temperature = 0.7,
      maxTokens = DEFAULT_MAX_TOKENS,
      topP = 1.0,
      frequencyPenalty = 0,
      presencePenalty = 0,
      route = "stream",
      signal,
    } = options;

    const openAIMessages = toOpenAIMessages(messages);
    const requestOpts = signal ? { signal } : undefined;

    let stream;
    try {
      stream = await getClient().chat.completions.create(
        {
          model: process.env.AZURE_OPENAI_MODEL,
          messages: openAIMessages,
          temperature,
          max_tokens: maxTokens,
          top_p: topP,
          frequency_penalty: frequencyPenalty,
          presence_penalty: presencePenalty,
          stream: true,
          stream_options: { include_usage: true },
        },
        requestOpts
      );
    } catch (streamOptErr) {
      // Fallback if an older Azure API version rejects stream_options
      if (/stream_options/i.test(String(streamOptErr?.message || ""))) {
        stream = await getClient().chat.completions.create(
          {
            model: process.env.AZURE_OPENAI_MODEL,
            messages: openAIMessages,
            temperature,
            max_tokens: maxTokens,
            top_p: topP,
            frequency_penalty: frequencyPenalty,
            presence_penalty: presencePenalty,
            stream: true,
          },
          requestOpts
        );
      } else {
        throw streamOptErr;
      }
    }

    let lastUsage = null;
    for await (const chunk of stream) {
      if (signal?.aborted) break;
      if (chunk?.usage) lastUsage = chunk.usage;
      const delta = chunk?.choices?.[0]?.delta?.content;
      if (delta) yield { text: delta };
    }
    logAzureUsage(route, lastUsage);
  } catch (error) {
    if (options?.signal?.aborted) return;
    console.error("Azure OpenAI Stream Error:", error);
    throw new Error(`Azure OpenAI API Error: ${error.message}`);
  }
}

module.exports = {
  DEFAULT_MAX_TOKENS,
  callAzureOpenAI,
  streamAzureOpenAI,
};
