# My AI Assistant

A small chatbot with a web page. You type, the AI answers. Built in Python
with [Gradio](https://gradio.app) (the web page) and the `openai` library
(the connection to the AI model).

You can swap between providers by editing `.env` — **no code changes needed**:

| PROVIDER | Cost | Notes |
|----------|------|-------|
| `gemini` | Free tier | Easiest. Get a key in 1 minute. |
| `openai` | Paid | Needs a credit card / paid key. |
| `ollama` | Free | Runs on your own PC. Needs 8 GB+ RAM. |

---

## Setup (Windows PowerShell)

### 1. Install Python
Already handled, but if you ever need it again:

```powershell
winget install --id Python.Python.3.12 -e
```

Close and reopen PowerShell afterwards so the `python` command is found.

### 2. Get a free Gemini API key
1. Go to <https://aistudio.google.com/apikey>
2. Sign in with a Google account.
3. Click **Create API key** and copy it.

### 3. Put the key in `.env`
In this folder, create a file named `.env` (copy `.env.example`):

```powershell
Copy-Item .env.example .env
notepad .env
```

Paste your key after `GEMINI_API_KEY=` and save.

### 4. Install the libraries (once)
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

> If PowerShell blocks the activate script, run once:
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

### 5. Run the app
```powershell
python app.py
```

A browser tab opens with the chat page. Type a message and press Enter.

---

## Everyday use

```powershell
.\.venv\Scripts\Activate.ps1
python app.py
```

## Switch provider later

Edit `.env`:

- **OpenAI:** set `PROVIDER=openai` and `OPENAI_API_KEY=sk-...`
- **Local/Ollama:** install [Ollama](https://ollama.com), run `ollama pull llama3.2`,
  then set `PROVIDER=ollama`
- **Different model:** set `MODEL=...` (e.g. `MODEL=gpt-4o` or `MODEL=gemini-2.0-flash`)

## Files

| File | What it is |
|------|-----------|
| `app.py` | The whole app |
| `.env` | Your secret key (never share it) |
| `.env.example` | Template with instructions |
| `requirements.txt` | Libraries to install |
| `.gitignore` | Keeps `.env` out of git |

## Troubleshooting

- **`python` not found** → reopen PowerShell, or reinstall Python from step 1.
- **`No API key found`** → check `.env` exists and the key is on the right line.
- **`401` / `invalid API key`** → the key is wrong or was copied with spaces.
- **`404` / model not found** → set an available `MODEL=` in `.env`.
- **Port already in use** → in `app.py` change `demo.launch(inbrowser=True)` to
  `demo.launch(inbrowser=True, server_port=7861)`.
