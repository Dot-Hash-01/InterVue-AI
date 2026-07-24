const { env } = require("../config/env");
const { createPublicError, generateGeminiText } = require("./geminiService");
const { buildQuestionPrompt } = require("../prompts/questionPrompt");

function validateInterviewPayload(body) {
  const config = body?.config || {};
  const turns = Array.isArray(body?.turns) ? body.turns : [];

  const requiredFields = ["company", "role", "experience", "interviewType", "difficulty"];
  const missingField = requiredFields.find((field) => !String(config[field] || "").trim());

  if (missingField) {
    throw createPublicError(400, `Missing required interview field: ${missingField}`);
  }

  const questionCount = Number(config.questionCount || 8);

  return {
    reason: body?.reason || "answer_submitted",
    config: {
      company: String(config.company).trim(),
      role: String(config.role).trim(),
      experience: String(config.experience).trim(),
      interviewType: String(config.interviewType).trim(),
      difficulty: String(config.difficulty).trim(),
      questionCount: Math.min(Math.max(questionCount, 1), env.maxQuestions)
    },
    turns: turns.slice(-10).map((turn) => ({
      question: String(turn.question || "").trim(),
      answer: String(turn.answer || "").trim()
    }))
  };
}

async function createNextQuestion(payload) {
  const prompt = buildQuestionPrompt(payload);
  const question = await generateGeminiText(prompt, {
    temperature: 0.6,
    maxOutputTokens: 1250
  });

  return question.replace(/^["']|["']$/g, "").trim();
}

module.exports = {
  createNextQuestion,
  validateInterviewPayload
};
