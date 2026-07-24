const {
  createNextQuestion,
  validateInterviewPayload
} = require("../services/interviewService");
const {
  createEvaluation,
  validateEvaluationPayload
} = require("../services/evaluationService");

async function nextQuestion(req, res, next) {
  try {
    const payload = validateInterviewPayload(req.body);
    const question = await createNextQuestion(payload);
    res.json({ question });
  } catch (error) {
    next(error);
  }
}

async function evaluateInterview(req, res, next) {
  try {
    const payload = validateEvaluationPayload(req.body);
    const report = await createEvaluation(payload);
    res.json(report);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  nextQuestion,
  evaluateInterview
};
