const { createPublicError, generateGeminiText, parseJsonResponse } = require("./geminiService");
const { buildEvaluationPrompt } = require("../prompts/evaluationPrompt");
const { buildJsonRepairPrompt } = require("../prompts/jsonRepairPrompt");

function validateEvaluationPayload(body) {
  const config = body?.config || {};
  const turns = Array.isArray(body?.turns) ? body.turns : [];

  if (!turns.length) {
    throw createPublicError(400, "At least one interview answer is required for evaluation.");
  }

  return {
    config,
    turns: turns.map((turn) => ({
      question: String(turn.question || "").trim(),
      answer: String(turn.answer || "").trim()
    })).filter((turn) => turn.question && turn.answer)
  };
}

async function createEvaluation(payload) {
  const prompt = buildEvaluationPrompt(payload);
  const text = await generateGeminiText(prompt, {
    temperature: 0.3,
    maxOutputTokens: 2400,
    responseMimeType: "application/json"
  });

  try {
    return normalizeReport(parseJsonResponse(text));
  } catch (error) {
    logParseFailure(text, error, "initial");
    return repairAndNormalizeEvaluation(text);
  }
}

async function repairAndNormalizeEvaluation(text) {
  const repairedText = await generateGeminiText(buildJsonRepairPrompt({ invalidJsonText: text }), {
    temperature: 0,
    maxOutputTokens: 1800,
    responseMimeType: "application/json"
  });

  try {
    return normalizeReport(parseJsonResponse(repairedText));
  } catch (error) {
    logParseFailure(repairedText, error, "repair");
    throw createPublicError(502, "Gemini returned an evaluation that could not be parsed.");
  }
}

function logParseFailure(text, error, stage) {
  if (process.env.NODE_ENV === "production") return;
  if (stage === "initial" && process.env.DEBUG_GEMINI !== "true") return;

  console.warn(`Gemini evaluation JSON parse failed during ${stage}:`, error.message);
  console.warn("Gemini evaluation raw response preview:", text.slice(0, 1200));
}

function normalizeReport(report) {
  return {
    overall: clampScore(report.overall),
    scores: {
      Communication: clampScore(report.scores?.Communication),
      "Role knowledge": clampScore(report.scores?.["Role knowledge"]),
      Relevance: clampScore(report.scores?.Relevance),
      Reasoning: clampScore(report.scores?.Reasoning)
    },
    strengths: normalizeList(report.strengths),
    improvements: normalizeList(report.improvements),
    recommendations: normalizeList(report.recommendations),
    perQuestionFeedback: Array.isArray(report.perQuestionFeedback)
      ? report.perQuestionFeedback.map((item) => ({
        question: String(item.question || ""),
        feedback: String(item.feedback || "")
      }))
      : []
  };
}

function clampScore(value) {
  const score = Number(value);
  if (Number.isNaN(score)) return 0;
  return Math.max(0, Math.min(100, Math.round(score)));
}

function normalizeList(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item || "").trim()).filter(Boolean).slice(0, 6);
}

module.exports = {
  createEvaluation,
  validateEvaluationPayload
};
