const express = require("express");
const { listTasks, createTask, updateTask } = require("../services/tasks");

const router = express.Router();

router.get("/", async (_req, res) => {
  res.json(await listTasks());
});

router.post("/", async (req, res) => {
  const title = String(req.body.title || "").trim();
  if (!title) return res.status(400).json({ error: "Task title is required." });
  res.status(201).json(await createTask(title));
});

router.patch("/:id", async (req, res) => {
  const patch = {};
  if (typeof req.body.done === "boolean") patch.done = req.body.done;
  res.json(await updateTask(req.params.id, patch));
});

module.exports = router;
