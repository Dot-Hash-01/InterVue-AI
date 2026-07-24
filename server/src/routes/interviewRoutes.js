const express = require("express");
const {
  nextQuestion,
  evaluateInterview
} = require("../controllers/interviewController");

const router = express.Router();

router.post("/next-question", nextQuestion);
router.post("/evaluate", evaluateInterview);

module.exports = router;
