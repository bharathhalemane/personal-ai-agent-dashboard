const os = require("os");
const { fetchJson } = require("./http");
const { listTasks, createTask } = require("./tasks");

function configured(name) {
  return Boolean(process.env[name] && process.env[name].trim());
}

function integrationState(name, isConfigured, setup) {
  return {
    name,
    configured: isConfigured,
    setup: isConfigured ? null : setup
  };
}

async function getNews() {
  const query = encodeURIComponent(process.env.NEWS_QUERY || "cybersecurity OR cloud OR devops");
  const url = `https://hn.algolia.com/api/v1/search_by_date?query=${query}&tags=story&hitsPerPage=8`;
  const data = await fetchJson(url);

  return {
    source: "Hacker News Algolia",
    updatedAt: new Date().toISOString(),
    items: (data.hits || []).map((item) => ({
      id: item.objectID,
      title: item.title,
      url: item.url || `https://news.ycombinator.com/item?id=${item.objectID}`,
      author: item.author,
      points: item.points,
      comments: item.num_comments,
      publishedAt: item.created_at
    })).filter((item) => item.title && item.url)
  };
}

async function getMarkets() {
  const ids = (process.env.MARKET_SYMBOLS || "bitcoin,ethereum")
    .split(",")
    .map((symbol) => symbol.trim())
    .filter(Boolean)
    .join(",");

  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=usd&include_24hr_change=true&include_last_updated_at=true`;
  const data = await fetchJson(url);

  return {
    source: "CoinGecko",
    updatedAt: new Date().toISOString(),
    assets: Object.entries(data).map(([id, value]) => ({
      id,
      priceUsd: value.usd,
      change24h: value.usd_24h_change,
      lastUpdatedAt: value.last_updated_at ? new Date(value.last_updated_at * 1000).toISOString() : null
    }))
  };
}

async function getWeather(options = {}) {
  const latitude = options.latitude || process.env.WEATHER_LATITUDE;
  const longitude = options.longitude || process.env.WEATHER_LONGITUDE;

  if (!latitude || !longitude) {
    return {
      ...integrationState("Weather", false, "Allow browser location access to show live local weather, or set WEATHER_LATITUDE and WEATHER_LONGITUDE as a fallback."),
      updatedAt: new Date().toISOString()
    };
  }

  const label = options.label || process.env.WEATHER_LABEL || "Configured location";
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&forecast_days=1&timezone=auto`;
  const data = await fetchJson(url);

  return {
    source: "Open-Meteo",
    updatedAt: new Date().toISOString(),
    location: label,
    coordinates: {
      latitude: Number(latitude),
      longitude: Number(longitude)
    },
    current: data.current,
    units: data.current_units
  };
}

async function getGithubActivity() {
  const username = process.env.GITHUB_USERNAME;
  const token = process.env.GITHUB_TOKEN;

  if (!username) {
    return {
      ...integrationState("GitHub", false, "Set GITHUB_USERNAME in .env to load public activity. Add GITHUB_TOKEN for private/rate-limit access."),
      updatedAt: new Date().toISOString(),
      events: []
    };
  }

  const data = await fetchJson(`https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=8`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

  return {
    ...integrationState("GitHub", true),
    source: "GitHub Events API",
    updatedAt: new Date().toISOString(),
    events: data.map((event) => ({
      id: event.id,
      type: event.type,
      repo: event.repo?.name,
      createdAt: event.created_at,
      url: event.repo?.url ? event.repo.url.replace("api.github.com/repos", "github.com") : null
    }))
  };
}

async function getCalendar() {
  const url = process.env.CALENDAR_ICS_URL;
  if (!url) {
    return {
      ...integrationState("Calendar", false, "Set CALENDAR_ICS_URL to a private iCal feed URL for upcoming events."),
      updatedAt: new Date().toISOString(),
      events: []
    };
  }

  const response = await fetch(url);
  if (!response.ok) throw new Error(`Calendar feed failed: ${response.status}`);
  const text = await response.text();
  const events = [...text.matchAll(/BEGIN:VEVENT([\s\S]*?)END:VEVENT/g)].slice(0, 8).map((match, index) => {
    const body = match[1];
    const summary = (body.match(/SUMMARY:(.*)/) || [])[1];
    const start = (body.match(/DTSTART(?:;[^:]*)?:(.*)/) || [])[1];
    const end = (body.match(/DTEND(?:;[^:]*)?:(.*)/) || [])[1];
    return { id: `${start}-${index}`, summary, start, end };
  }).filter((event) => event.summary);

  return {
    ...integrationState("Calendar", true),
    source: "iCalendar feed",
    updatedAt: new Date().toISOString(),
    events
  };
}

async function getEmailSummary() {
  const hasEmailConfig = configured("EMAIL_HOST") && configured("EMAIL_USER") && configured("EMAIL_PASSWORD");
  if (!hasEmailConfig) {
    return {
      ...integrationState("Email", false, "Set EMAIL_HOST, EMAIL_USER, and EMAIL_PASSWORD to enable inbox summaries."),
      updatedAt: new Date().toISOString(),
      summaries: []
    };
  }

  return {
    ...integrationState("Email", false, "Email credentials are present. Install and configure a mail adapter such as imapflow before enabling message access."),
    updatedAt: new Date().toISOString(),
    summaries: []
  };
}

async function getSystemStats() {
  const cpus = os.cpus();
  const load = os.loadavg();
  const totalMemory = os.totalmem();
  const freeMemory = os.freemem();

  return {
    source: "Node OS module",
    updatedAt: new Date().toISOString(),
    hostname: os.hostname(),
    platform: os.platform(),
    uptimeSeconds: os.uptime(),
    cpu: {
      cores: cpus.length,
      model: cpus[0]?.model,
      load1m: load[0],
      load5m: load[1],
      load15m: load[2]
    },
    memory: {
      total: totalMemory,
      free: freeMemory,
      used: totalMemory - freeMemory,
      usedPercent: totalMemory ? ((totalMemory - freeMemory) / totalMemory) * 100 : 0
    }
  };
}

async function getDashboardSnapshot() {
  const settled = await Promise.allSettled([
    getNews(),
    getMarkets(),
    getWeather(),
    getGithubActivity(),
    getCalendar(),
    getEmailSummary(),
    getSystemStats(),
    listTasks()
  ]);

  const keys = ["news", "markets", "weather", "github", "calendar", "email", "system", "tasks"];
  return settled.reduce((snapshot, result, index) => {
    snapshot[keys[index]] = result.status === "fulfilled"
      ? result.value
      : { error: result.reason.message, updatedAt: new Date().toISOString() };
    return snapshot;
  }, {});
}

async function runTool(name, args = {}) {
  switch (name) {
    case "get_news":
      return getNews();
    case "get_markets":
      return getMarkets();
    case "get_weather":
      return getWeather();
    case "get_github":
      return getGithubActivity();
    case "get_calendar":
      return getCalendar();
    case "get_email":
      return getEmailSummary();
    case "get_system":
      return getSystemStats();
    case "list_tasks":
      return listTasks();
    case "create_task":
      if (!args.title) throw new Error("create_task requires a title.");
      return createTask(args.title, "agent");
    case "get_dashboard_snapshot":
      return getDashboardSnapshot();
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

module.exports = {
  getNews,
  getMarkets,
  getWeather,
  getGithubActivity,
  getCalendar,
  getEmailSummary,
  getSystemStats,
  getDashboardSnapshot,
  runTool
};
