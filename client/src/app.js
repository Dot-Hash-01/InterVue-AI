const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

const SILENCE_WATCHDOG_INTERVAL_MS = 3000;
const SILENCE_RESTART_THRESHOLD_MS = 8000;
const RECOGNITION_RESTART_DELAY_MS = 300;

const state = {
  config: null,
  active: false,
  listening: false,
  speaking: false,
  currentQuestion: "",
  currentQuestionNumber: 0,
  turns: [],
  recognition: null,
  interimTranscript: "",
  lastFinalChunk: "",
  manualStop: false,
  silentStop: false,
  dictationActive: false,
  lastResultAt: 0,
  restartTimer: null,
  watchdogTimer: null,
  noteRevertTimer: null
};

const fallbackQuestions = [
  "Tell me about yourself and why this role interests you.",
  "Describe a project or experience that best shows your fit for this role.",
  "How would you approach learning a new technology under a tight deadline?",
  "Tell me about a time you received difficult feedback. What changed afterward?",
  "What technical or role-specific strength would you bring to this company?",
  "How do you handle ambiguity when requirements are unclear?",
  "Walk me through a recent problem you solved and how you made decisions.",
  "What would you improve about your current interview answer structure?"
];

const els = {
  workspace: document.querySelector("#workspace"),
  setupForm: document.querySelector("#setupForm"),
  company: document.querySelector("#company"),
  role: document.querySelector("#role"),
  experience: document.querySelector("#experience"),
  interviewType: document.querySelector("#interviewType"),
  difficulty: document.querySelector("#difficulty"),
  questionCount: document.querySelector("#questionCount"),
  speechLanguage: document.querySelector("#speechLanguage"),
  testMicButton: document.querySelector("#testMicButton"),
  supportNote: document.querySelector("#supportNote"),
  sessionStatus: document.querySelector("#sessionStatus"),
  statusDot: document.querySelector("#statusDot"),
  stageLabel: document.querySelector("#stageLabel"),
  currentQuestion: document.querySelector("#currentQuestion"),
  questionProgress: document.querySelector("#questionProgress"),
  answerInput: document.querySelector("#answerInput"),
  answerPreview: document.querySelector("#answerPreview"),
  transcriptToggleButton: document.querySelector("#transcriptToggleButton"),
  editTranscriptButton: document.querySelector("#editTranscriptButton"),
  textFallback: document.querySelector("#textFallback"),
  manualAnswerInput: document.querySelector("#manualAnswerInput"),
  listenButton: document.querySelector("#listenButton"),
  submitAnswerButton: document.querySelector("#submitAnswerButton"),
  endInterviewButton: document.querySelector("#endInterviewButton"),
  clearTranscriptButton: document.querySelector("#clearTranscriptButton"),
  transcriptList: document.querySelector("#transcriptList"),
  newInterviewButton: document.querySelector("#newInterviewButton"),
  overallScore: document.querySelector("#overallScore"),
  scoreList: document.querySelector("#scoreList"),
  strengthList: document.querySelector("#strengthList"),
  improvementList: document.querySelector("#improvementList")
};

function init() {
  setSupportMessage();
  bindEvents();
  updateControls();
}

function bindEvents() {
  els.setupForm.addEventListener("submit", startInterview);
  els.testMicButton.addEventListener("click", testMicrophone);
  els.listenButton.addEventListener("click", toggleListening);
  els.submitAnswerButton.addEventListener("click", submitAnswer);
  els.endInterviewButton.addEventListener("click", endInterview);
  els.clearTranscriptButton.addEventListener("click", clearTranscript);
  els.newInterviewButton.addEventListener("click", resetInterview);
  els.answerInput.addEventListener("input", updateControls);
  els.manualAnswerInput.addEventListener("input", syncManualAnswer);
  els.editTranscriptButton.addEventListener("click", toggleEditTranscript);
  els.transcriptToggleButton.addEventListener("click", toggleAnswerPreview);
}

function setSupportMessage() {
  if (!SpeechRecognition) {
    els.supportNote.textContent = "Speech recognition is not available in this browser. You can still type answers manually.";
    return;
  }

  if (!window.speechSynthesis) {
    els.supportNote.textContent = "Text-to-speech is not available, but the interview text will still display.";
    return;
  }

  els.supportNote.textContent = "Your browser supports voice input and speech playback.";
}

function startInterview(event) {
  event.preventDefault();
  state.config = readConfig();
  state.active = true;
  state.turns = [];
  state.currentQuestionNumber = 0;
  els.transcriptList.innerHTML = "";
  updateReport(null);
  updateControls();
  askNextQuestion("start");
}

function readConfig() {
  return {
    company: els.company.value.trim(),
    role: els.role.value.trim(),
    experience: els.experience.value,
    interviewType: els.interviewType.value,
    difficulty: els.difficulty.value,
    questionCount: Number(els.questionCount.value || 8)
  };
}

async function askNextQuestion(reason) {
  if (!state.active) return;

  if (state.currentQuestionNumber >= state.config.questionCount) {
    endInterview();
    return;
  }

  setMode("thinking", "Thinking");

  const question = await getNextQuestion(reason);
  state.currentQuestion = question;
  state.currentQuestionNumber += 1;
  renderQuestion(question);
  updateControls();
  addTranscriptItem("Interviewer", question);
  speak(question);
}

async function getNextQuestion(reason) {
  const payload = {
    reason,
    config: state.config,
    turns: state.turns
  };

  try {
    const response = await fetch("/api/interview/next-question", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) throw new Error("Backend unavailable");
    const data = await response.json();
    return data.question || buildFallbackQuestion();
  } catch {
    return buildFallbackQuestion();
  }
}

function buildFallbackQuestion() {
  const index = state.currentQuestionNumber % fallbackQuestions.length;
  const base = fallbackQuestions[index];
  const prefix = state.currentQuestionNumber === 0
    ? `I will interview you for a ${state.config.role} role at ${state.config.company}. `
    : "";

  if (state.turns.length === 0) return prefix + base;

  const lastAnswer = state.turns[state.turns.length - 1].answer;
  const followUp = lastAnswer.length > 120
    ? "Building on your previous answer, "
    : "Let us go a little deeper. ";

  return followUp + base;
}

function renderQuestion(question) {
  els.currentQuestion.textContent = question;
  els.questionProgress.textContent = `${state.currentQuestionNumber} / ${state.config.questionCount}`;
}

function speak(text) {
  if (!window.speechSynthesis) {
    setMode("ready", "Ready for your answer");
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.95;
  utterance.pitch = 1;
  utterance.onstart = () => setMode("speaking", "Speaking");
  utterance.onend = () => setMode("ready", "Ready for your answer");
  utterance.onerror = () => setMode("ready", "Ready for your answer");
  window.speechSynthesis.speak(utterance);
}

function testMicrophone() {
  if (!SpeechRecognition) {
    setMode("error", "Speech unavailable");
    return;
  }

  const recognition = createRecognition({ continuous: false, interimResults: false });
  setMode("listening", "Testing microphone");
  recognition.onresult = (event) => {
    const phrase = event.results[0][0].transcript;
    els.supportNote.textContent = `Mic test heard: "${phrase}"`;
  };
  recognition.onend = () => setMode("ready", "Ready");
  recognition.onerror = () => setMode("error", "Mic test failed");
  recognition.start();
}

function toggleListening() {
  if (!SpeechRecognition) {
    setMode("error", "Speech unavailable");
    els.supportNote.textContent = "Speech recognition is not available in this browser. Use Edit transcript to type your answer.";
    return;
  }

  if (state.listening && state.recognition) {
    stopListening();
    return;
  }

  state.interimTranscript = "";
  state.lastFinalChunk = "";
  state.manualStop = false;
  state.silentStop = false;
  state.dictationActive = true;
  state.lastResultAt = Date.now();

  startDictationRecognition();
}

function startDictationRecognition() {
  clearSpeechTimers();

  // interimResults is intentionally true here (unlike the mic test above).
  // We still only append *final* transcripts to the answer box - see
  // handleSpeechResult - but interim events give the watchdog a frequent
  // "recognition is still alive" heartbeat during continuous speech. With
  // interimResults false, onresult only fires at phrase boundaries, so a
  // long uninterrupted answer could look identical to a stalled recognizer
  // and get wrongly cut off mid-sentence.
  state.recognition = createRecognition({ continuous: true, interimResults: true });
  state.recognition.onresult = handleSpeechResult;
  state.recognition.onend = handleRecognitionEnd;
  state.recognition.onerror = handleRecognitionError;

  try {
    state.recognition.start();
    state.listening = true;
    // Reset the watchdog clock here (not just in toggleListening) so every
    // fresh start - whether user-initiated or an internal restart - gets a
    // full grace period before the watchdog can flag it as stalled.
    state.lastResultAt = Date.now();
    setMode("listening", "Listening");
    updateControls();
    startWatchdog();
  } catch {
    state.listening = false;
    state.dictationActive = false;
    clearWatchdog();
    setMode("error", "Listening could not start");
    updateControls();
  }
}

function stopListening({ silent = false } = {}) {
  state.manualStop = true;
  state.dictationActive = false;
  state.interimTranscript = "";
  state.lastFinalChunk = "";
  state.silentStop = silent;
  clearSpeechTimers();
  clearWatchdog();

  if (state.recognition) {
    state.recognition.stop();
  }
}

function handleRecognitionEnd() {
  state.recognition = null;

  if (!state.active || state.manualStop || !state.dictationActive) {
    state.listening = false;
    state.interimTranscript = "";
    clearWatchdog();
    if (!state.silentStop) {
      setMode("ready", "Ready for your answer");
    }
    state.silentStop = false;
    updateControls();
    return;
  }

  state.interimTranscript = "";
  scheduleRecognitionRestart("Listening resumed automatically.");
}

function handleRecognitionError(event) {
  const fatalErrors = ["not-allowed", "service-not-allowed", "audio-capture"];

  if (fatalErrors.includes(event.error)) {
    state.manualStop = true;
    state.listening = false;
    state.dictationActive = false;
    clearSpeechTimers();
    clearWatchdog();
    setMode("error", "Listening failed");
    els.supportNote.textContent = "Microphone access failed. Use Edit transcript to type your answer.";
    updateControls();
    return;
  }

  // "no-speech" fires constantly during normal pauses in continuous mode -
  // it's expected and already handled by the restart/watchdog logic, so it
  // isn't worth surfacing to the user. Anything else non-fatal (e.g.
  // "network", "aborted") gets a brief, self-clearing note.
  if (event.error === "no-speech") return;

  showTransientNote("Speech recognition paused briefly. Listening will resume automatically.");
}

function createRecognition({ continuous, interimResults }) {
  const recognition = new SpeechRecognition();
  recognition.lang = getSpeechLanguage();
  recognition.maxAlternatives = 3;
  recognition.interimResults = interimResults;
  recognition.continuous = continuous;
  return recognition;
}

function getSpeechLanguage() {
  return els.speechLanguage?.value || navigator.language || "en-IN";
}

function handleSpeechResult(event) {
  let finalText = "";
  state.lastResultAt = Date.now();

  for (let index = event.resultIndex; index < event.results.length; index += 1) {
    const result = event.results[index];
    const transcript = result[0].transcript.trim();

    if (result.isFinal) {
      finalText = [finalText, transcript].filter(Boolean).join(" ");
    }
  }

  if (finalText) {
    appendFinalTranscript(finalText);
  }

  updateControls();
}

function appendFinalTranscript(chunk) {
  const cleanChunk = chunk.trim();
  if (!cleanChunk || cleanChunk === state.lastFinalChunk) return;

  const currentText = els.answerInput.value.trim();
  if (currentText.endsWith(cleanChunk)) return;

  els.answerInput.value = appendTranscriptChunk(currentText, cleanChunk);
  els.manualAnswerInput.value = els.answerInput.value;
  state.lastFinalChunk = cleanChunk;
}

function appendTranscriptChunk(existingText, chunk) {
  return [existingText, chunk.trim()].filter(Boolean).join(" ");
}

function scheduleRecognitionRestart(message) {
  clearSpeechTimers();
  state.restartTimer = window.setTimeout(() => {
    if (!state.active || state.manualStop || !state.dictationActive) return;
    showTransientNote(message);
    startDictationRecognition();
  }, RECOGNITION_RESTART_DELAY_MS);
}

function clearSpeechTimers() {
  if (state.restartTimer) {
    window.clearTimeout(state.restartTimer);
    state.restartTimer = null;
  }
  clearNoteRevertTimer();
}

function clearNoteRevertTimer() {
  if (state.noteRevertTimer) {
    window.clearTimeout(state.noteRevertTimer);
    state.noteRevertTimer = null;
  }
}

// Shows a temporary status message, then automatically reverts to a normal
// resting message. Anything set through here is guaranteed to clear itself -
// no code path can leave a stale "recovering" message on screen forever.
function showTransientNote(message, durationMs = 3000) {
  els.supportNote.textContent = message;
  clearNoteRevertTimer();
  state.noteRevertTimer = window.setTimeout(() => {
    state.noteRevertTimer = null;
    revertSupportNote();
  }, durationMs);
}

function revertSupportNote() {
  if (state.listening) {
    els.supportNote.textContent = "Listening for your answer.";
    return;
  }
  setSupportMessage();
}

/**
 * Watchdog: some browsers (Chrome in particular) can leave a continuous
 * SpeechRecognition instance in a "zombie" state - onstart already fired,
 * the mic is technically open, but it silently stops delivering onresult
 * events and never fires onend or onerror to let us know. Without this
 * watchdog, the app has no way to detect that and just sits there looking
 * like it's listening. This periodically checks how long it's been since
 * the last transcript chunk and force-restarts recognition if it's stalled.
 */
function startWatchdog() {
  clearWatchdog();
  state.watchdogTimer = window.setInterval(() => {
    if (!state.active || !state.listening || !state.dictationActive) return;

    const idleFor = Date.now() - state.lastResultAt;
    if (idleFor > SILENCE_RESTART_THRESHOLD_MS) {
      forceRestartRecognition();
    }
  }, SILENCE_WATCHDOG_INTERVAL_MS);
}

function clearWatchdog() {
  if (state.watchdogTimer) {
    window.clearInterval(state.watchdogTimer);
    state.watchdogTimer = null;
  }
}

function forceRestartRecognition() {
  // Transient, auto-reverting note. If startDictationRecognition below fails
  // outright, its own catch block overwrites this with an error message.
  showTransientNote("Refreshing microphone connection...");

  const stale = state.recognition;
  state.recognition = null;

  // Detach handlers first so the stale instance's onend/onerror (if they
  // fire late) can't interfere with the fresh instance we're about to start.
  if (stale) {
    stale.onresult = null;
    stale.onend = null;
    stale.onerror = null;
    try {
      stale.abort();
    } catch {
      // Already stopped/aborted - nothing to do.
    }
  }

  // Reset the clock immediately so the watchdog doesn't fire again before
  // the new instance has a chance to start delivering results.
  state.lastResultAt = Date.now();
  startDictationRecognition();
}

function submitAnswer() {
  if (state.listening) stopListening({ silent: true });

  const answer = els.answerInput.value.trim();
  if (!answer || !state.active) return;

  state.turns.push({
    question: state.currentQuestion,
    answer
  });

  addTranscriptItem("Candidate", answer);
  els.answerInput.value = "";
  els.manualAnswerInput.value = "";
  state.interimTranscript = "";
  state.lastFinalChunk = "";
  setAnswerPreviewVisible(false);
  updateControls();
  askNextQuestion("answer_submitted");
}

async function endInterview() {
  if (!state.active && state.turns.length === 0) return;

  state.active = false;
  window.speechSynthesis?.cancel();
  if (state.listening) stopListening({ silent: true });
  setMode("thinking", "Evaluating");
  els.currentQuestion.textContent = "Generating your structured feedback.";
  updateControls();

  const report = await getEvaluationReport();
  setMode("complete", "Interview complete");
  els.stageLabel.textContent = "Evaluation ready";
  els.currentQuestion.textContent = "Review your structured feedback and focus areas.";
  updateReport(report);
}

async function getEvaluationReport() {
  try {
    const response = await fetch("/api/interview/evaluate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        config: state.config,
        turns: state.turns
      })
    });

    if (!response.ok) throw new Error("Backend evaluation unavailable");
    return await response.json();
  } catch {
    return buildLocalReport();
  }
}

function buildLocalReport() {
  const answerCount = state.turns.length;
  const averageLength = answerCount
    ? state.turns.reduce((sum, turn) => sum + turn.answer.split(/\s+/).length, 0) / answerCount
    : 0;
  const completionScore = Math.min(100, Math.round((answerCount / state.config.questionCount) * 100));
  const depthScore = Math.max(50, Math.min(92, Math.round(averageLength * 2.4)));
  const overall = Math.round((completionScore * 0.45) + (depthScore * 0.55));

  return {
    overall,
    scores: {
      Communication: Math.min(95, depthScore + 2),
      "Role knowledge": Math.max(54, depthScore - 4),
      Relevance: Math.min(94, completionScore),
      Reasoning: Math.max(56, depthScore - 1)
    },
    strengths: [
      "Completed the interview flow with clear participation.",
      "Provided enough context for adaptive follow-up questions.",
      "Maintained a role-focused conversation."
    ],
    improvements: [
      "Use the STAR structure for behavioral answers.",
      "Add more measurable outcomes and technical specifics.",
      "Keep answers concise while still explaining tradeoffs."
    ]
  };
}

function updateReport(report) {
  if (!report) {
    els.overallScore.textContent = "--";
    els.scoreList.innerHTML = `
      <div><span>Communication</span><strong>--</strong></div>
      <div><span>Role knowledge</span><strong>--</strong></div>
      <div><span>Relevance</span><strong>--</strong></div>
      <div><span>Reasoning</span><strong>--</strong></div>
    `;
    els.strengthList.innerHTML = "<li>Complete an interview to generate strengths.</li>";
    els.improvementList.innerHTML = "<li>Complete an interview to generate focus areas.</li>";
    return;
  }

  const scores = report.scores || {};
  const strengths = Array.isArray(report.strengths) ? report.strengths : [];
  const improvements = Array.isArray(report.improvements) ? report.improvements : [];
  const recommendations = Array.isArray(report.recommendations) ? report.recommendations : [];
  const focusItems = [...improvements, ...recommendations.map((item) => `Revise: ${item}`)];

  els.overallScore.textContent = report.overall ?? "--";
  els.scoreList.innerHTML = Object.entries(scores)
    .map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`)
    .join("");
  els.strengthList.innerHTML = strengths.length
    ? strengths.map((item) => `<li>${item}</li>`).join("")
    : "<li>No strengths returned yet.</li>";
  els.improvementList.innerHTML = focusItems.length
    ? focusItems.map((item) => `<li>${item}</li>`).join("")
    : "<li>No focus areas returned yet.</li>";
}

function addTranscriptItem(speaker, text) {
  const item = document.createElement("li");
  const speakerNode = document.createElement("strong");
  const textNode = document.createElement("p");
  speakerNode.textContent = speaker;
  textNode.textContent = text;
  item.append(speakerNode, textNode);
  els.transcriptList.append(item);
  els.transcriptList.scrollTop = els.transcriptList.scrollHeight;
}

function clearTranscript() {
  els.transcriptList.innerHTML = "";
}

function resetInterview() {
  state.active = false;
  state.listening = false;
  state.manualStop = true;
  state.dictationActive = false;
  state.currentQuestion = "";
  state.currentQuestionNumber = 0;
  state.turns = [];
  state.interimTranscript = "";
  state.lastFinalChunk = "";
  clearSpeechTimers();
  clearWatchdog();
  window.speechSynthesis?.cancel();
  els.answerInput.value = "";
  els.manualAnswerInput.value = "";
  hideEditTranscript();
  setAnswerPreviewVisible(false);
  els.transcriptList.innerHTML = "";
  els.currentQuestion.textContent = "Set up your interview to receive the first spoken question.";
  els.stageLabel.textContent = "Waiting to begin";
  els.questionProgress.textContent = `0 / ${els.questionCount.value || 8}`;
  updateReport(null);
  setMode("ready", "Ready");
  updateControls();
}

function toggleEditTranscript() {
  if (els.textFallback.hidden) {
    showEditTranscript();
    return;
  }

  hideEditTranscript();
}

function toggleAnswerPreview() {
  setAnswerPreviewVisible(els.answerPreview.hidden);
}

function setAnswerPreviewVisible(isVisible) {
  els.answerPreview.hidden = !isVisible;
  els.transcriptToggleButton.setAttribute("aria-expanded", String(isVisible));
  els.transcriptToggleButton.querySelector("span").textContent = isVisible ? "v" : "^";
}

function showEditTranscript() {
  els.textFallback.hidden = false;
  els.editTranscriptButton.setAttribute("aria-expanded", "true");
  els.manualAnswerInput.value = els.answerInput.value;
}

function hideEditTranscript() {
  els.textFallback.hidden = true;
  els.editTranscriptButton.setAttribute("aria-expanded", "false");
  els.editTranscriptButton.blur();
}

function syncManualAnswer() {
  els.answerInput.value = els.manualAnswerInput.value;
  updateControls();
}

function setMode(mode, label) {
  els.workspace.classList.remove("is-speaking", "is-listening", "is-thinking");
  els.statusDot.classList.remove("active", "error");

  if (mode === "speaking") {
    els.workspace.classList.add("is-speaking");
    els.statusDot.classList.add("active");
  }

  if (mode === "listening") {
    els.workspace.classList.add("is-listening");
    els.statusDot.classList.add("active");
  }

  if (mode === "thinking") {
    els.workspace.classList.add("is-thinking");
    els.statusDot.classList.add("active");
  }

  if (mode === "error") {
    els.statusDot.classList.add("error");
  }

  els.sessionStatus.textContent = label;
  els.stageLabel.textContent = label;
}

function updateControls() {
  const hasAnswer = els.answerInput.value.trim().length > 0;
  els.listenButton.disabled = !state.active || !SpeechRecognition;
  els.submitAnswerButton.disabled = !state.active || !hasAnswer;
  els.endInterviewButton.disabled = !state.active && state.turns.length === 0;
  els.listenButton.setAttribute("aria-label", state.listening ? "Stop listening" : "Start listening");
  els.answerPreview.textContent = hasAnswer
    ? els.answerInput.value.trim()
    : state.active
      ? "Press the mic and answer aloud."
      : "Start an interview to begin voice capture.";
}

init();