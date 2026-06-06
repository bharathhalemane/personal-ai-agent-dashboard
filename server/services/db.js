const { MongoClient } = require("mongodb");

let db = null;
let memoryTasks = [];

async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 2000 });
  await client.connect();
  db = client.db();
  await db.collection("tasks").createIndex({ createdAt: -1 });
  return db;
}

function getDb() {
  return db;
}

function getMemoryTasks() {
  return memoryTasks;
}

function setMemoryTasks(tasks) {
  memoryTasks = tasks;
}

module.exports = {
  connectDatabase,
  getDb,
  getMemoryTasks,
  setMemoryTasks
};
