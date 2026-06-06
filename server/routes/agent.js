const express = require("express");
const { runTool } = require("../services/integrations");

const router = express.Router();

const toolSpecs = [
  {
    name: "get_dashboard_snapshot",
    description: "Fetch a complete live snapshot of all dashboard integrations.",
    parameters: { type: "object", properties: {} }
  },
  {
    name: "get_news",
    description: "Fetch live technology and security news.",
    parameters: { type: "object", properties: {} }
  },
  {
    name: "get_markets",
    description: "Fetch live crypto market prices.",
    parameters: { type: "object", properties: {} }
  },
  {
    name: "get_weather",
    description: "Fetch current weather for the configured location.",
    parameters: { type: "object", properties: {} }
  },
  {
    name: "get_github",
    description: "Fetch recent GitHub activity for the configured user.",
    parameters: { type: "object", properties: {} }
  },
  {
    name: "get_system",
    description: "Fetch current machine health and resource statistics.",
    parameters: { type: "object", properties: {} }
  },
  {
    name: "list_tasks",
    description: "List dashboard tasks.",
    parameters: { type: "object", properties: {} }
  },
  {
    name: "create_task",
    description: "Create a task in the dashboard.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "The task title to add." }
      },
      required: ["title"]
    }
  }
];

function chooseTools(message, context = {}) {
  const text = message.toLowerCase();
  const tools = new Set();

  if (/news|headline|security|incident|outage|cloud/.test(text)) tools.add("get_news");
  if (/stock|crypto|bitcoin|ethereum|market|price/.test(text)) tools.add("get_markets");
  if (/weather|temperature|rain|wind/.test(text)) tools.add("get_weather");
  if (/github|commit|repo|pull|issue/.test(text)) tools.add("get_github");
  if (/cpu|memory|system|host|load|uptime/.test(text)) tools.add("get_system");
  if (/task|todo|to-do/.test(text)) tools.add("list_tasks");
  if (!tools.size || /brief|summary|overview|dashboard|status/.test(text)) tools.add("get_dashboard_snapshot");

  const addTaskMatch = message.match(/(?:add|create|make)\s+(?:a\s+)?(?:task|todo|to-do)\s*(?:to|for|:)?\s+(.+)/i);
  const selectedTools = [...tools].map((name) => {
    if (name === "get_weather" && context.location) {
      return {
        name,
        args: {
          latitude: context.location.latitude,
          longitude: context.location.longitude,
          label: "Live location"
        }
      };
    }

    return { name, args: {} };
  });

  if (addTaskMatch?.[1]) {
    return [{ name: "create_task", args: { title: addTaskMatch[1].trim() } }, ...selectedTools];
  }

  return selectedTools;
}

function summarizeResults(message, results) {
  const lines = [`I checked live dashboard tools for: "${message}".`];

  for (const result of results) {
    if (result.tool === "openai") continue;

    if (result.error) {
      lines.push(`${result.tool}: ${result.error}`);
      continue;
    }

    const data = result.data;
    if (result.tool === "get_news") {
      const top = data.items?.slice(0, 3).map((item) => item.title).join("; ");
      lines.push(`News: ${top || "no current stories returned"}.`);
    } else if (result.tool === "get_markets") {
      const assets = data.assets?.map((asset) => `${asset.id} $${Number(asset.priceUsd).toLocaleString()} (${Number(asset.change24h || 0).toFixed(2)}% 24h)`).join(", ");
      lines.push(`Markets: ${assets || "no prices returned"}.`);
    } else if (result.tool === "get_weather") {
      if (data.current) {
        lines.push(`Weather in ${data.location}: ${data.current.temperature_2m}${data.units.temperature_2m}, feels like ${data.current.apparent_temperature}${data.units.apparent_temperature}.`);
      } else {
        lines.push(`Weather: ${data.setup || "live weather is not available yet"}.`);
      }
    } else if (result.tool === "get_github") {
      lines.push(data.configured ? `GitHub: ${data.events?.length || 0} recent public events loaded.` : `GitHub: ${data.setup}`);
    } else if (result.tool === "get_system") {
      lines.push(`System: memory ${Number(data.memory?.usedPercent || 0).toFixed(0)}% used, 1m load ${Number(data.cpu?.load1m || 0).toFixed(2)}.`);
    } else if (result.tool === "list_tasks") {
      lines.push(`Tasks: ${data.length} open or tracked items in the dashboard.`);
    } else if (result.tool === "create_task") {
      lines.push(`Task created: ${data.title}.`);
    } else if (result.tool === "get_dashboard_snapshot") {
      const newsCount = data.news?.items?.length || 0;
      const marketCount = data.markets?.assets?.length || 0;
      const taskCount = Array.isArray(data.tasks) ? data.tasks.length : 0;
      lines.push(`Snapshot: ${newsCount} news items, ${marketCount} market assets, ${taskCount} tasks, system telemetry refreshed.`);
    }
  }

  return lines.join("\n");
}

async function askOpenAI(message, toolResults) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: "gpt-4.1-mini",
      messages: [
        {
          role: "system",
          content: "You are an AI operations assistant embedded in a personal IT dashboard. Use the provided live tool results. Be concise, action-oriented, and do not invent data."
        },
        {
          role: "user",
          content: JSON.stringify({ request: message, liveToolResults: toolResults })
        }
      ],
      temperature: 0.2
    })
  });

  if (!response.ok) throw new Error(`OpenAI request failed: ${response.status}`);
  const data = await response.json();
  return data.choices?.[0]?.message?.content || null;
}

router.get("/tools", (_req, res) => {
  res.json(toolSpecs);
});

router.post("/chat", async (req, res) => {
  const message = String(req.body.message || "").trim();
  if (!message) return res.status(400).json({ error: "Message is required." });

  const context = {
    location: req.body.location && Number.isFinite(Number(req.body.location.latitude)) && Number.isFinite(Number(req.body.location.longitude))
      ? {
        latitude: Number(req.body.location.latitude),
        longitude: Number(req.body.location.longitude)
      }
      : null
  };
  const selected = chooseTools(message, context);
  const toolResults = [];

  for (const tool of selected) {
    try {
      toolResults.push({ tool: tool.name, data: await runTool(tool.name, tool.args) });
    } catch (error) {
      toolResults.push({ tool: tool.name, error: error.message });
    }
  }

  let answer = null;
  let modelError = null;
  try {
    answer = await askOpenAI(message, toolResults);
  } catch (error) {
    modelError = error.message;
  }

  res.json({
    answer: answer || summarizeResults(message, toolResults),
    toolResults,
    usedModel: Boolean(answer),
    modelError,
    updatedAt: new Date().toISOString()
  });
});

module.exports = router;
