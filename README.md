# ChatAI jaff

A complete, modern, ChatGPT-style AI assistant web application — React + Vite + Tailwind CSS on the frontend, Node.js + Express + SQLite on the backend, with real streaming responses from configurable LLM providers.

No fake or canned replies: if your API key is missing or the provider is unavailable, the app shows a clear, actionable error.

---

## Features

- **Real streaming AI** — token-by-token responses over Server-Sent Events (SSE)
- **Configurable providers** — Google Gemini (free tier), Groq (free tier), OpenRouter (free models), Ollama (local, free), OpenAI, or any OpenAI-compatible API
- **Secure keys** — keys live only in `.env` on the server and are never exposed to the browser
- **Conversation memory** — full chat history is sent to the model; history is saved locally in SQLite
- **Chat management** — new chat, search, auto-generated titles, rename, delete individual chats, clear conversation, delete all, JSON export
- **Rich messages** — GitHub-flavored Markdown, tables, syntax-highlighted code blocks with copy buttons, message copy, timestamps
- **Controls** — Enter to send, Shift+Enter for newline, Stop generating, Regenerate response, animated thinking indicator
- **Design** — responsive desktop/tablet/mobile layout, collapsible mobile drawer sidebar, dark & light themes, smooth animations, custom assistant name and system prompt
- **Keyboard shortcuts** — `Ctrl/⌘ + K` new chat, `Ctrl/⌘ + B` sidebar, `Ctrl/⌘ + ,` settings, `Ctrl/⌘ + Shift + L` clear chat, `Esc` stop generating

---

## Prerequisites

- **Node.js 22.5+** (recommended; Node 26 LTS works great). Node 22.5+ includes built-in `node:sqlite`, so no native database compilation is required. On older Node 20.x, the app automatically falls back to a local JSON file store.
- npm (included with Node.js)
- An API key from a supported provider (or Ollama running locally)

---

## Quick start (Windows PowerShell)

### 0. Install Node.js (if not already installed)

```powershell
winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
```

Approve the administrator prompt if Windows asks, then **close and reopen PowerShell** so `node` and `npm` are on PATH. Verify with `node -v` (22.5+ recommended).

### 1. Install dependencies

```powershell
npm run install:all
```

### 2. Add a free API key

Copy the example env file:

```powershell
Copy-Item .env.example .env
notepad .env
```

**Easiest free option — Google Gemini:**
1. Visit <https://aistudio.google.com/apikey> and sign in with a Google account.
2. Click **Create API key** and copy it.
3. In `.env`, set `GEMINI_API_KEY=your_actual_key_here` (replace `put_your_key_here`).

Other free options:
- **Groq:** `PROVIDER=groq` + `GROQ_API_KEY=...` — <https://console.groq.com/keys>
- **OpenRouter:** `PROVIDER=openrouter` + `OPENROUTER_API_KEY=...` — <https://openrouter.ai/keys>
- **Ollama (100% local, no key):** install from <https://ollama.com>, run `ollama pull llama3.2`, then set `PROVIDER=ollama` in `.env`

### 3. Run in development mode

```powershell
npm run dev
```

This starts both servers concurrently:
- Frontend (Vite): <http://localhost:5173>
- Backend (Express): <http://localhost:3001>

Open **http://localhost:5173** in your browser. Vite automatically proxies `/api` requests to the backend.

### 4. Or run a single-server production build

```powershell
npm run build
npm start
```

Open **http://localhost:3001** — Express serves the built React app and the API from the same port.

---

## Provider configuration (`.env`)

| `PROVIDER` | Default model | Key variable | Cost |
|---|---|---|---|
| `gemini` | `gemini-2.5-flash` | `GEMINI_API_KEY` | Free tier |
| `groq` | `llama-3.3-70b-versatile` | `GROQ_API_KEY` | Free tier |
| `openrouter` | `openrouter/free` | `OPENROUTER_API_KEY` | Free models available |
| `ollama` | `llama3.2` | none | Free, runs locally |
| `openai` | `gpt-4o-mini` | `OPENAI_API_KEY` | Paid |
| `custom` | set `MODEL=` | `API_KEY` (optional) | Depends on endpoint |

Optional overrides:
```dotenv
MODEL=gemini-2.5-flash
BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
PORT=3001
ASSISTANT_NAME=ChatAI jaff
SYSTEM_PROMPT=You are a helpful assistant.
```

> After editing `.env`, restart the server (`npm run dev` or `npm start`).

---

## Project structure

```
.
├── .env.example          # Environment template (copy to .env)
├── package.json          # Root scripts (dev, build, start, test)
├── client/               # React + Vite + Tailwind frontend
│   ├── src/
│   │   ├── App.jsx       # State, streaming, keyboard shortcuts
│   │   ├── api.js        # REST + SSE client
│   │   ├── components/   # Sidebar, ChatWindow, Message, Markdown, Composer, SettingsModal, EmptyState
│   │   ├── hooks/        # useTheme
│   │   └── utils/        # time formatting & history grouping
│   └── vite.config.js    # Dev proxy to :3001
├── server/               # Express backend
│   ├── index.js          # Server entry, static serving
│   ├── config.js         # Provider presets and env parsing
│   ├── db.js             # SQLite (built-in node:sqlite) with JSON fallback
│   ├── providers.js      # Streaming OpenAI-compatible LLM adapter
│   ├── routes/api.js     # REST API + SSE chat endpoint
│   ├── data/             # SQLite database (created at runtime, gitignored)
│   └── test/api.test.js  # End-to-end API tests (mock LLM)
└── legacy/               # Earlier Python/Gradio prototype (preserved)
```

---

## API endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Provider/model readiness |
| `GET` / `PUT` | `/api/settings` | Assistant name, system prompt, safe provider status |
| `GET` / `POST` | `/api/conversations` | List / create conversations |
| `GET` / `PATCH` / `DELETE` | `/api/conversations/:id` | Read / rename / delete conversation |
| `DELETE` | `/api/conversations/:id/messages` | Clear one conversation |
| `DELETE` | `/api/conversations` | Delete all conversations |
| `POST` | `/api/chat/stream` | Stream an AI reply (SSE: `meta`, `delta`, `done`, `error`) |

---

## Testing

```powershell
npm test
```

Runs automated integration tests against a local mock LLM server: health, settings safety, streaming, conversation memory, regenerate, CRUD, and provider error handling.

---

## Troubleshooting

- **"No valid API key configured"** — check `.env` next to `package.json`, make sure the key for your chosen `PROVIDER` is filled in (not `put_your_key_here`), then restart the server.
- **"Authentication failed (401)"** — key is invalid or has spaces; regenerate it from your provider's dashboard.
- **"Model or endpoint not found (404)"** — set `MODEL=` in `.env` to a model your provider supports.
- **"Rate limit (429)"** — free-tier quota reached; wait or switch provider.
- **"Cannot connect to the ChatAI jaff server"** — make sure `npm run dev` (both servers) or `npm start` is running.
- **Port 3001 already in use** — set `PORT=3002` in `.env` and update the proxy target in `client/vite.config.js`.
- **Ollama connection refused** — run `ollama serve` and `ollama pull llama3.2` first.

---

## Security notes

- API keys are read server-side from `.env` via `dotenv`; `/api/settings` only returns boolean `hasKey` and the env variable *name*, never the key itself.
- `.env` is excluded by `.gitignore`. Never commit it or share it.
- Chat history is stored locally in `server/data/chatai.db` (or `.json` fallback) — nothing is sent anywhere except your configured AI provider.
