const express = require("express");
const path = require("path");
const healthRoutes = require("./routes/healthRoutes");
const interviewRoutes = require("./routes/interviewRoutes");

const app = express();
const clientPath = path.resolve(__dirname, "../../client");

app.use(express.json({ limit: "1mb" }));

app.use("/api/health", healthRoutes);
app.use("/api/interview", interviewRoutes);

app.use(express.static(clientPath));

app.get("/", (_req, res) => {
  res.sendFile(path.join(clientPath, "index.html"));
});

app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    res.status(404).json({ error: "API route not found" });
    return;
  }

  res.sendFile(path.join(clientPath, "index.html"));
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({
    error: err.publicMessage || "Something went wrong. Please try again."
  });
});

module.exports = app;
