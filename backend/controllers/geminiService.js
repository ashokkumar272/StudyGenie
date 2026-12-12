// Handles all Gemini API calls using the official Gemini SDK
const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

const callGeminiAPI = async (contents, config = { temperature: 0.7 }) => {
  // The @google/genai SDK expects 'contents' and optional 'config'
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents,
    config,
  });
  return response;
};

module.exports = {
  callGeminiAPI,
};