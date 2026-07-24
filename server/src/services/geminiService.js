const { env } = require("../config/env");

function createPublicError(status, message) {
  const error = new Error(message);
  error.status = status;
  error.publicMessage = message;
  return error;
}

async function generateGeminiText(prompt, options = {}) {
  if (!env.geminiApiKey) {
    throw createPublicError(
      503,
      "Gemini is not configured. Add GEMINI_API_KEY to enable AI responses."
    );
  }

  const model = options.model || env.geminiModel;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.geminiApiKey}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }]
        }
      ],
      generationConfig: {
        temperature: options.temperature ?? 0.55,
        maxOutputTokens: options.maxOutputTokens ?? 800,
        responseMimeType: options.responseMimeType
      }
    })
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const detail = data.error?.message || "Gemini request failed.";
    throw createPublicError(response.status, detail);
  }

  const text = data.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("")
    .trim();

  if (!text) {
    throw createPublicError(502, "Gemini returned an empty response.");
  }

  return text;
}

function parseJsonResponse(text) {
  const cleaned = text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const extracted = extractJsonObject(cleaned);
    return JSON.parse(extracted);
  }
}

function extractJsonObject(text) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("No JSON object found in model response.");
  }

  return text.slice(start, end + 1);
}

module.exports = {
  createPublicError,
  generateGeminiText,
  parseJsonResponse
};
