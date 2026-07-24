function buildJsonRepairPrompt({ invalidJsonText }) {
  return `
Convert the following text into valid strict JSON only.

Rules:
- Return only one JSON object.
- Do not include markdown fences.
- Do not include explanations.
- Preserve the intended evaluation content.
- Use this exact shape:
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

Text to repair:
${invalidJsonText}
`.trim();
}

module.exports = { buildJsonRepairPrompt };
