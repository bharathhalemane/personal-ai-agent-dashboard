require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const integrationsRouter = require("./routes/integrations");
const agentRouter = require("./routes/agent");
const tasksRouter = require("./routes/tasks");
const { connectDatabase } = require("./services/db");

const app = express();
const port = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.use("/api/integrations", integrationsRouter);
app.use("/api/agent", agentRouter);
app.use("/api/tasks", tasksRouter);

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "ai-agent-dashboard",
    time: new Date().toISOString()
  });
});

const clientDist = path.join(__dirname, "..", "client", "dist");
app.use(express.static(clientDist));
app.get("*", (_req, res) => {
  res.sendFile(path.join(clientDist, "index.html"));
});

connectDatabase()
  .catch((error) => {
    console.warn("MongoDB unavailable; task storage will use in-memory fallback.", error.message);
  })
  .finally(() => {
    app.listen(port, () => {
      console.log(`AI Agent Dashboard API listening on http://127.0.0.1:${port}`);
    });
  });
