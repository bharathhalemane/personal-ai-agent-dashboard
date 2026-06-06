# AI Agent Dashboard

A MERN-stack personal dashboard for a busy IT professional. The app keeps one screen filled with live operational context, quick actions, and an AI agent that calls real backend tools instead of relying on dummy data.

## What It Includes

- Live news from Hacker News Algolia, filtered by `NEWS_QUERY`
- Live crypto prices from CoinGecko
- Live-location weather from Open-Meteo using browser geolocation
- GitHub public activity from the GitHub Events API
- System monitoring from the Node OS module
- Calendar connection via a private iCal feed URL
- Email integration status with clear setup requirements
- Task creation and completion backed by MongoDB, with an in-memory fallback when MongoDB is unavailable
- AI agent route that selects and calls live tools, creates tasks, and optionally uses OpenAI for natural-language synthesis

No widget displays fake sample values. If an integration is not configured or unavailable, the dashboard shows the actual setup or error state.

## Tech Stack

- MongoDB
- Express
- React
- Node.js
- Vite

## Quick Start

1. Install dependencies:

```bash
npm install
```

2. Create your environment file:

```bash
cp .env.example .env
```

3. Edit `.env` with the integrations you want:

```bash
PORT=4000
MONGODB_URI=mongodb://127.0.0.1:27017/ai-agent-dashboard
OPENAI_API_KEY=
GITHUB_USERNAME=your-github-username
GITHUB_TOKEN=
NEWS_QUERY=cybersecurity OR cloud OR devops
MARKET_SYMBOLS=bitcoin,ethereum
WEATHER_LATITUDE=
WEATHER_LONGITUDE=
WEATHER_LABEL=
CALENDAR_ICS_URL=
```

4. Start MongoDB locally if you want persistent tasks.

5. Run the app:

```bash
npm run dev
```

6. Open:

```text
http://127.0.0.1:5173
```

The API runs at:

```text
http://127.0.0.1:4000
```

When the dashboard opens, the browser asks for location permission. If allowed, the Weather panel requests current weather for that live latitude and longitude. If denied, the dashboard shows a permission/setup state instead of showing a fake location.

## AI Agent

The agent endpoint is:

```text
POST /api/agent/chat
```

Example request:

```json
{
  "message": "Give me a live status brief and add a task to review cloud security headlines"
}
```

The agent chooses tools from the request, executes them on the server, and returns both:

- `answer`: concise operator-friendly response
- `toolResults`: the live tool calls and returned data

When `OPENAI_API_KEY` is configured, the agent uses OpenAI to synthesize the live tool outputs. Without it, the server still behaves as a tool-using agent with deterministic live summaries.

## Live Data Endpoints

```text
GET /api/integrations/snapshot
GET /api/integrations/news
GET /api/integrations/markets
GET /api/integrations/weather
GET /api/integrations/weather?latitude=12.9716&longitude=77.5946&label=Live%20location
GET /api/integrations/github
GET /api/integrations/calendar
GET /api/integrations/email
GET /api/integrations/system
```

## Task Endpoints

```text
GET /api/tasks
POST /api/tasks
PATCH /api/tasks/:id
```

## Production Build

```bash
npm run build
npm start
```

After building, Express serves the React app from `client/dist`.

## Notes

- CoinGecko and Hacker News are public APIs and may rate-limit requests.
- GitHub works with only `GITHUB_USERNAME` for public activity. Add `GITHUB_TOKEN` for better rate limits.
- Weather uses browser geolocation in the dashboard. `WEATHER_LATITUDE`, `WEATHER_LONGITUDE`, and `WEATHER_LABEL` can still be used as server-side fallback values.
- Calendar requires a private `.ics` feed URL.
- Email credentials are intentionally not read until a mail adapter is added. The dashboard reports this as a setup state instead of fabricating summaries.
