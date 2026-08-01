# InterVue-AI

InterVue AI is a voice-first mock interview web app. The current version includes a static HTML/CSS/JS frontend and a Node.js Express backend ready to call Google Gemini from the server.

## Live Demo

Try the hosted version here:

- [InterVue AI Demo](https://intervue-ai-dothash.duckdns.org)

## What the app does

- Starts an interview using company, role, experience, interview type, difficulty, and question count inputs
- Streams an adaptive spoken question flow using the browser’s speech recognition and speech synthesis APIs
- Lets the candidate answer aloud or type manually if voice input is unavailable
- Submits the full transcript to the backend for evaluation
- Returns a normalized structured report with:
  - overall score
  - category scores
  - strengths
  - improvement areas
  - recommendations
  - per-question feedback

## Project structure

```text
.
├── client/
│   ├── index.html
│   └── src/
│       ├── app.js
│       └── styles.css
├── server/
│   ├── package.json
│   └── src/
│       ├── app.js
│       ├── server.js
│       ├── config/
│       ├── controllers/
│       ├── prompts/
│       ├── routes/
│       └── services/
├── Dockerfile
├── .env.example
└── README.md
```

## Tech stack

- Frontend: HTML, CSS, and JavaScript
- Backend: Node.js + Express
- AI integration: Google Gemini Generative Language API
- Speech-to-Text: Browser Web Speech API
- Text-to-Speech: Browser SpeechSynthesis API
- Containerization: Docker
- Deployment: AWS EC2 instance + Caddy reverse proxy + DuckDNS dynamic DNS service
- Secrets: AWS/environment variables

## How it works

### Frontend flow

The browser UI in [client/index.html](client/index.html) and [client/src/app.js](client/src/app.js) manages:

- interview setup
- microphone testing
- speech-to-text capture
- transcript display
- answer submission
- local report rendering

When the backend is unavailable or Gemini is not configured, the frontend automatically falls back to local question generation and a local scoring report so the interview flow remains usable.

### Backend flow

The Node server in [server/src/app.js](server/src/app.js) exposes the following API routes:

- `GET /api/health` — health check and environment info
- `POST /api/interview/next-question` — generate the next interview question
- `POST /api/interview/evaluate` — evaluate the interview transcript and return a structured report

The backend uses these service layers:

- [server/src/services/geminiService.js](server/src/services/geminiService.js) for Gemini requests and JSON parsing
- [server/src/services/interviewService.js](server/src/services/interviewService.js) for interview question validation and generation
- [server/src/services/evaluationService.js](server/src/services/evaluationService.js) for evaluation request validation, JSON repair, and report normalization

## API behavior

### Generate the next question

Request:

```http
POST /api/interview/next-question
Content-Type: application/json
```

Body:

```json
{
  "reason": "answer_submitted",
  "config": {
    "company": "IBM",
    "role": "Software Engineer",
    "experience": "Mid-level",
    "interviewType": "Technical",
    "difficulty": "Medium",
    "questionCount": 8
  },
  "turns": []
}
```

### Evaluate the interview

Request:

```http
POST /api/interview/evaluate
Content-Type: application/json
```

Body:

```json
{
  "config": {
    "company": "IBM",
    "role": "Software Engineer",
    "experience": "Mid-level",
    "interviewType": "Technical",
    "difficulty": "Medium"
  },
  "turns": [
    {
      "question": "Tell me about yourself.",
      "answer": "I currently work as a software engineer..."
    }
  ]
}
```

## Local Setup

1. Install backend dependencies:

```bash
cd server
npm install
```

2. Create a `.env` file in the repo root:

```bash
cp .env.example .env
```

3. Add your Gemini key to `.env`:

```bash
GEMINI_API_KEY=your_key_here
```

4. Start the server:

```bash
npm start
```

5. Open:

```text
http://localhost:3000
```

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
