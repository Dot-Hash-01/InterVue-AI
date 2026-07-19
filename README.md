# InterVue-AI

InterVue AI is a voice-first mock interview web app. The current version includes a static HTML/CSS/JS frontend and a Node.js Express backend ready to call Google Gemini from the server.

## Run Locally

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

Without `GEMINI_API_KEY`, the frontend still works with local fallback questions and a local fallback report.
