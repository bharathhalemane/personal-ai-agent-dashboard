import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  Bot,
  CalendarDays,
  Check,
  CloudSun,
  Cpu,
  Github,
  Mail,
  Newspaper,
  Plus,
  RefreshCw,
  Send,
  TrendingUp
} from "lucide-react";
import "./styles/app.css";

const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:4000";

async function api(path, options) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || response.statusText);
  }
  return response.json();
}

function formatTime(value) {
  if (!value) return "Not reported";
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    month: "short",
    day: "numeric"
  }).format(new Date(value));
}

function formatBytes(value) {
  if (!Number.isFinite(value)) return "Not reported";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let size = value;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size.toFixed(unit ? 1 : 0)} ${units[unit]}`;
}

function Panel({ title, icon: Icon, children, action, className = "" }) {
  return (
    <section className={`panel ${className}`}>
      <div className="panelHeader">
        <div className="panelTitle">
          <Icon size={17} aria-hidden="true" />
          <h2>{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function EmptyState({ message }) {
  return <div className="emptyState">{message}</div>;
}

function ErrorState({ message }) {
  return <div className="errorState">{message}</div>;
}

function NewsPanel({ data }) {
  if (data?.error) return <ErrorState message={data.error} />;
  const items = data?.items || [];
  return (
    <div className="stack">
      {items.length ? items.slice(0, 5).map((item) => (
        <a className="newsItem" href={item.url} target="_blank" rel="noreferrer" key={item.id}>
          <span>{item.title}</span>
          <small>{item.points ?? 0} pts - {item.comments ?? 0} comments - {formatTime(item.publishedAt)}</small>
        </a>
      )) : <EmptyState message="No live news returned by the provider." />}
    </div>
  );
}

function MarketsPanel({ data }) {
  if (data?.error) return <ErrorState message={data.error} />;
  const assets = data?.assets || [];
  return (
    <div className="marketGrid">
      {assets.length ? assets.map((asset) => (
        <div className="metricTile" key={asset.id}>
          <small>{asset.id}</small>
          <strong>${Number(asset.priceUsd).toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong>
          <span className={Number(asset.change24h) >= 0 ? "positive" : "negative"}>
            {Number(asset.change24h || 0).toFixed(2)}% 24h
          </span>
        </div>
      )) : <EmptyState message="No live market prices returned." />}
    </div>
  );
}

function WeatherPanel({ data }) {
  if (data?.error) return <ErrorState message={data.error} />;
  if (!data?.current) return <EmptyState message="Weather provider did not return current conditions." />;
  return (
    <div className="weatherNow">
      <div>
        <small>{data.location}</small>
        <strong>{data.current.temperature_2m}{data.units.temperature_2m}</strong>
        {data.coordinates && (
          <small>
            {Number(data.coordinates.latitude).toFixed(3)}, {Number(data.coordinates.longitude).toFixed(3)}
          </small>
        )}
      </div>
      <div className="weatherStats">
        <span>Feels {data.current.apparent_temperature}{data.units.apparent_temperature}</span>
        <span>Wind {data.current.wind_speed_10m}{data.units.wind_speed_10m}</span>
        <span>Humidity {data.current.relative_humidity_2m}{data.units.relative_humidity_2m}</span>
      </div>
    </div>
  );
}

function GithubPanel({ data }) {
  if (data?.error) return <ErrorState message={data.error} />;
  if (!data?.configured) return <EmptyState message={data?.setup || "GitHub is not connected."} />;
  return (
    <div className="stack">
      {data.events?.length ? data.events.slice(0, 5).map((event) => (
        <a className="activityItem" href={event.url || "#"} target="_blank" rel="noreferrer" key={event.id}>
          <span>{event.type.replace("Event", "")}</span>
          <small>{event.repo} - {formatTime(event.createdAt)}</small>
        </a>
      )) : <EmptyState message="No recent public GitHub events returned." />}
    </div>
  );
}

function SystemPanel({ data }) {
  if (data?.error) return <ErrorState message={data.error} />;
  if (!data?.memory) return <EmptyState message="System telemetry unavailable." />;
  return (
    <div className="systemGrid">
      <div className="metricTile">
        <small>Memory</small>
        <strong>{Number(data.memory.usedPercent).toFixed(0)}%</strong>
        <span>{formatBytes(data.memory.used)} used</span>
      </div>
      <div className="metricTile">
        <small>CPU load</small>
        <strong>{Number(data.cpu.load1m).toFixed(2)}</strong>
        <span>{data.cpu.cores} cores</span>
      </div>
      <div className="metricTile">
        <small>Host</small>
        <strong>{data.hostname}</strong>
        <span>{data.platform}</span>
      </div>
    </div>
  );
}

function IntegrationPanel({ calendar, email }) {
  const rows = [
    { icon: CalendarDays, label: "Calendar", data: calendar },
    { icon: Mail, label: "Email", data: email }
  ];
  return (
    <div className="stack">
      {rows.map(({ icon: Icon, label, data }) => (
        <div className="connectRow" key={label}>
          <Icon size={17} />
          <div>
            <strong>{label}</strong>
            <small>{data?.configured ? `${data.events?.length || data.summaries?.length || 0} live items loaded` : data?.setup}</small>
          </div>
        </div>
      ))}
    </div>
  );
}

function TaskPanel({ tasks, onCreate, onToggle }) {
  const [title, setTitle] = useState("");

  function submit(event) {
    event.preventDefault();
    if (!title.trim()) return;
    onCreate(title.trim());
    setTitle("");
  }

  return (
    <div className="taskPanel">
      <form className="taskForm" onSubmit={submit}>
        <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Add a quick task" />
        <button type="submit" title="Add task"><Plus size={17} /></button>
      </form>
      <div className="stack">
        {tasks?.length ? tasks.slice(0, 6).map((task) => (
          <button className={`taskRow ${task.done ? "done" : ""}`} key={task._id} onClick={() => onToggle(task)}>
            <span className="checkDot">{task.done && <Check size={13} />}</span>
            <span>{task.title}</span>
          </button>
        )) : <EmptyState message="No tasks yet. Add one or ask the agent to create it." />}
      </div>
    </div>
  );
}

function AgentPanel({ onTaskChange, liveLocation }) {
  const [message, setMessage] = useState("");
  const [conversation, setConversation] = useState([]);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const text = message.trim();
    if (!text || busy) return;

    setConversation((items) => [...items, { role: "user", text }]);
    setMessage("");
    setBusy(true);
    try {
      const data = await api("/api/agent/chat", {
        method: "POST",
        body: JSON.stringify({ message: text, location: liveLocation })
      });
      setConversation((items) => [...items, {
        role: "agent",
        text: data.answer,
        tools: data.toolResults?.map((result) => result.tool) || [],
        model: data.usedModel
      }]);
      if (data.toolResults?.some((result) => result.tool === "create_task")) onTaskChange();
    } catch (error) {
      setConversation((items) => [...items, { role: "agent", text: error.message, tools: [] }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="agent">
      <div className="conversation" aria-live="polite">
        {conversation.length ? conversation.slice(-5).map((item, index) => (
          <div className={`bubble ${item.role}`} key={`${item.role}-${index}`}>
            <p>{item.text}</p>
            {item.tools?.length ? <small>Tools: {item.tools.join(", ")}{item.model ? " - OpenAI enabled" : ""}</small> : null}
          </div>
        )) : (
          <EmptyState message="Ask for a live status brief, create a task, check markets, weather, GitHub, news, or system health." />
        )}
      </div>
      <form className="agentForm" onSubmit={submit}>
        <input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Ask the agent for a live brief" />
        <button type="submit" disabled={busy} title="Send"><Send size={17} /></button>
      </form>
    </div>
  );
}

function App() {
  const [snapshot, setSnapshot] = useState(null);
  const [liveLocation, setLiveLocation] = useState(null);
  const [locationMessage, setLocationMessage] = useState("Requesting live location weather...");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  async function load(isRefresh = false, locationOverride = liveLocation) {
    isRefresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      const nextSnapshot = await api("/api/integrations/snapshot");
      if (locationOverride) {
        const params = new URLSearchParams({
          latitude: String(locationOverride.latitude),
          longitude: String(locationOverride.longitude),
          label: "Live location"
        });
        nextSnapshot.weather = await api(`/api/integrations/weather?${params.toString()}`);
      } else {
        nextSnapshot.weather = {
          configured: false,
          setup: locationMessage,
          updatedAt: new Date().toISOString()
        };
      }
      setSnapshot(nextSnapshot);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationMessage("Live location is not available in this browser.");
      load(false, null);
      const fallbackTimer = setInterval(() => load(true, null), 120000);
      return () => clearInterval(fallbackTimer);
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const location = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        };
        setLiveLocation(location);
        setLocationMessage("Using your browser location for live weather.");
        load(false, location);
      },
      () => {
        setLocationMessage("Allow location access to show weather for your current location.");
        load(false, null);
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000
      }
    );

    const timer = setInterval(() => load(true), 120000);
    return () => clearInterval(timer);
  }, []);

  const openTasks = useMemo(() => (snapshot?.tasks || []).filter((task) => !task.done).length, [snapshot]);

  async function createTask(title) {
    const task = await api("/api/tasks", { method: "POST", body: JSON.stringify({ title }) });
    setSnapshot((current) => ({ ...current, tasks: [task, ...(current?.tasks || [])] }));
  }

  async function toggleTask(task) {
    const updated = await api(`/api/tasks/${task._id}`, {
      method: "PATCH",
      body: JSON.stringify({ done: !task.done })
    });
    setSnapshot((current) => ({
      ...current,
      tasks: (current?.tasks || []).map((item) => item._id === task._id ? updated : item)
    }));
  }

  return (
    <main className="appShell">
      <header className="topBar">
        <div>
          <h1>AI Agent Dashboard</h1>
          <p>Live operations brief for a busy IT professional</p>
        </div>
        <div className="topActions">
          <div className="statusPill">
            <Activity size={15} />
            <span>{openTasks} open tasks</span>
          </div>
          <button className="iconButton" onClick={() => load(true)} disabled={refreshing} title="Refresh live data">
            <RefreshCw size={18} className={refreshing ? "spin" : ""} />
          </button>
        </div>
      </header>

      {error && <ErrorState message={error} />}
      {loading && <div className="loading">Loading live dashboard data...</div>}

      {!loading && snapshot && (
        <div className="dashboardGrid">
          <Panel title="AI Agent" icon={Bot} className="agentPanel">
            <AgentPanel onTaskChange={() => load(true)} liveLocation={liveLocation} />
          </Panel>

          <Panel title="Markets" icon={TrendingUp}>
            <MarketsPanel data={snapshot.markets} />
          </Panel>

          <Panel title="Weather" icon={CloudSun}>
            <WeatherPanel data={snapshot.weather?.current ? snapshot.weather : { error: snapshot.weather?.setup || locationMessage }} />
          </Panel>

          <Panel title="News" icon={Newspaper} className="wide">
            <NewsPanel data={snapshot.news} />
          </Panel>

          <Panel title="Tasks" icon={Check}>
            <TaskPanel tasks={snapshot.tasks} onCreate={createTask} onToggle={toggleTask} />
          </Panel>

          <Panel title="System" icon={Cpu}>
            <SystemPanel data={snapshot.system} />
          </Panel>

          <Panel title="GitHub" icon={Github}>
            <GithubPanel data={snapshot.github} />
          </Panel>

          <Panel title="Calendar & Email" icon={CalendarDays}>
            <IntegrationPanel calendar={snapshot.calendar} email={snapshot.email} />
          </Panel>
        </div>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
