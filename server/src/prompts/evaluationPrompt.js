function buildEvaluationPrompt({ config, turns }) {
  const transcript = turns.map((turn, index) => (
    `Question ${index + 1}: ${turn.question}\nAnswer ${index + 1}: ${turn.answer}`
  )).join("\n\n");

  return `
Evaluate this mock interview for a ${config.role || "target"} role at ${config.company || "the target company"}.

Context:
- Experience: ${config.experience || "Not specified"}
- Interview type: ${config.interviewType || "Mixed"}
- Difficulty: ${config.difficulty || "Medium"}

Transcript:
${transcript}

Return strict JSON only with this exact shape:
{
  "overall": 82,
  "scores": {
    "Communication": 84,
    "Role knowledge": 78,
    "Relevance": 85,
    "Reasoning": 80
  },
  "strengths": ["..."],
  "improvements": ["..."],
  "recommendations": ["..."],
  "perQuestionFeedback": [
    {
      "question": "...",
      "feedback": "..."
    }
  ]
}

Scoring rules:
- Scores must be numbers from 0 to 100.
- Give actionable, cautious feedback.
- Do not make a definitive hiring decision.
- Mention public/general readiness only.
`.trim();
}

module.exports = { buildEvaluationPrompt };
