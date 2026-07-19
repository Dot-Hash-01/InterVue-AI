function buildQuestionPrompt({ reason, config, turns }) {
  const history = turns.length
    ? turns.map((turn, index) => (
      `Turn ${index + 1}\nInterviewer: ${turn.question}\nCandidate: ${turn.answer}`
    )).join("\n\n")
    : "No previous answers yet.";

  return `
You are InterVue AI, a professional mock interviewer.

Interview context:
- Company: ${config.company}
- Role: ${config.role}
- Experience: ${config.experience}
- Interview type: ${config.interviewType}
- Difficulty: ${config.difficulty}
- Question target: ${config.questionCount}
- Request reason: ${reason}

Conversation so far:
${history}

Rules:
- Ask exactly one clear interview question.
- Adapt to the candidate's previous answer when history exists.
- Use only public/general company and role context.
- Do not claim to know confidential company interview processes.
- Do not coach, score, or reveal evaluation criteria during the active interview.
- Keep the question concise enough to be spoken aloud.

Return only the next interviewer question as plain text.
`.trim();
}

module.exports = { buildQuestionPrompt };
