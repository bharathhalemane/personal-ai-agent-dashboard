const { ObjectId } = require("mongodb");
const { randomUUID } = require("crypto");
const { getDb, getMemoryTasks, setMemoryTasks } = require("./db");

async function listTasks() {
  const db = getDb();
  if (!db) {
    return getMemoryTasks().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  return db.collection("tasks").find({}).sort({ createdAt: -1 }).limit(20).toArray();
}

async function createTask(title, source = "manual") {
  const task = {
    title: title.trim(),
    done: false,
    source,
    createdAt: new Date().toISOString()
  };

  const db = getDb();
  if (!db) {
    const memoryTask = { ...task, _id: randomUUID() };
    setMemoryTasks([memoryTask, ...getMemoryTasks()].slice(0, 20));
    return memoryTask;
  }

  const result = await db.collection("tasks").insertOne(task);
  return { ...task, _id: result.insertedId };
}

async function updateTask(id, patch) {
  const db = getDb();
  if (!db) {
    const tasks = getMemoryTasks().map((task) => task._id === id ? { ...task, ...patch } : task);
    setMemoryTasks(tasks);
    return tasks.find((task) => task._id === id);
  }

  await db.collection("tasks").updateOne({ _id: new ObjectId(id) }, { $set: patch });
  return db.collection("tasks").findOne({ _id: new ObjectId(id) });
}

module.exports = {
  listTasks,
  createTask,
  updateTask
};
