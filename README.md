# Personal Assistant (Voice + Text, Local LLM)

A full‑stack, voice‑first personal assistant you can run locally. It reads email (IMAP), sets alarms, drafts LinkedIn posts, and chats using a local LLM via Ollama. The UI features a holographic face with real‑time lip‑sync and streaming speech.

## Features
- Voice and text control (push‑to‑talk: hold Space)
- Real‑time streaming responses (tokens) with incremental TTS
- Holographic SVG face with idle/processing/speaking animations
- Email inbox (IMAP) listing
- Alarms with real‑time triggers via Socket.IO
- LinkedIn post draft generation
- Local LLM (Ollama) – free, offline, configurable model

## Tech Stack
- Backend: Node.js, TypeScript, Express, Socket.IO, LowDB, ImapFlow, node‑schedule
- Frontend: Vite + React + TypeScript, Web Speech API (STT/TTS), Socket.IO client
- LLM: Ollama (e.g., `llama3.1:8b`, `phi4`, `llama3.2:3b`)

## Project Structure
```
PersonalAssistant/
├─ server/                 # Express + Socket.IO backend (TypeScript, NodeNext ESM)
│  ├─ src/
│  │  ├─ index.ts         # App entry (Express/Socket.IO)
│  │  ├─ routes/
│  │  │  ├─ assistant.ts  # /api/assistant (models, chat with streaming)
│  │  │  ├─ email.ts      # /api/email (IMAP inbox)
│  │  │  └─ tasks.ts      # /api/tasks (alarms, linkedin draft)
│  │  └─ utils/           # config, db (LowDB), scheduler, llm (Ollama)
│  ├─ tsconfig.json
│  └─ package.json
├─ web/                    # Vite React UI (TypeScript)
│  └─ src/
│     ├─ App.tsx          # Main app (voice, TTS, streaming UI)
│     ├─ holo.css         # Holographic UI styles
│     ├─ components/
│     │  ├─ HoloFace.tsx  # SVG holographic face (default)
│     │  └─ SketchfabFace.tsx (optional hologram, not default)
│     └─ lib/             # API + socket helpers
├─ start_all.sh            # Start Ollama + backend + frontend
├─ stop_all.sh             # Stop Ollama + backend + frontend
└─ logs/                   # Runtime logs (created by scripts)
```

## Prerequisites
- Node.js 18+
- macOS with Apple Silicon recommended (Metal acceleration via Ollama)
- Ollama installed and on PATH: `https://ollama.com/download`
- Optional (Email): IMAP enabled and an app password (e.g., Gmail)

## Quick Start
1) Pull a model (example):
```bash
ollama serve &
ollama pull llama3.1:8b
```
2) Start everything:
```bash
./start_all.sh
```
3) Open the UI:
- Frontend: http://localhost:5173
- Health check: http://localhost:4000/api/health

4) Stop everything:
```bash
./stop_all.sh
```

## Configuration
Create `server/.env` with:
```
PORT=4000
CLIENT_ORIGINS=http://localhost:5173

# Ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.1:8b
OLLAMA_NUM_CTX=2048
OLLAMA_TEMPERATURE=0.7
# Performance tuning
OLLAMA_NUM_THREAD=4
OLLAMA_KEEP_ALIVE=10m

# IMAP (optional: enable to list inbox emails)
IMAP_HOST=imap.gmail.com
IMAP_PORT=993
IMAP_SECURE=true
IMAP_USER=your-email@gmail.com
IMAP_PASSWORD=your-app-password
```
Frontend config: create `web/.env.local` (optional):
```
VITE_API_BASE_URL=http://localhost:4000
```

## Usage
- Hold Space to speak. Release to stop. The face shows Listening → Processing → Speaking.
- Type in the bottom input and press Enter or the Send button.
- Streaming: text appears immediately; the assistant starts speaking as sentences complete.
- Emails panel (if IMAP configured) shows recent inbox subjects.
- Alarms: create from UI or `POST /api/tasks/alarms` and receive `alarm:trigger` events.

## API Endpoints (selected)
- `GET /api/health` → `{ ok: true }`
- `GET /api/assistant/models` → `{ models: string[] }`
- `POST /api/assistant/chat` → `{ text }` and streaming chunks via Socket.IO `assistant:message`
- `GET /api/email/inbox?limit=20` → `{ emails: [...] }` (requires IMAP config)
- `GET /api/tasks/alarms` → `{ alarms: [...] }`
- `POST /api/tasks/alarms` → body `{ timeIso, message }`
- `DELETE /api/tasks/alarms/:id`
- `POST /api/tasks/linkedin/draft` → body `{ topic, tone }`

## Development
Backend:
```bash
cd server
npm install
npm run dev
```
Frontend:
```bash
cd web
npm install
npm run dev
```
Notes:
- Backend uses NodeNext ESM – local imports include `.js` extensions in TS source.
- Dev uses `node --loader ts-node/esm` for TypeScript ESM.

## Performance Tips (Apple Silicon)
- Use smaller/quantized models (`llama3.2:3b`, `phi4`) for fastest replies
- Environment tuning:
  - `OLLAMA_NUM_THREAD=4` (M1 has 4 performance cores)
  - `OLLAMA_NUM_CTX=1024–2048` (smaller → faster)
  - `num_predict` set in code to ~256 (lower for snappier)
  - `OLLAMA_KEEP_ALIVE=10m` keeps the runner warm

## Optional: 3D Hologram
- The SVG face is default. A Sketchfab viewer component exists (`SketchfabFace.tsx`).
- To try it, toggle the `useSketchfab` boolean in `web/src/App.tsx`.
- Some networks block `static.sketchfab.com` – the viewer won’t load if blocked.

## Troubleshooting
- No chat responses:
  - Ensure Ollama is running: `curl http://localhost:11434/api/tags`
  - Check server logs: `logs/server.log`
- TypeScript ESM import errors:
  - Keep `.js` extensions on relative imports in server TS source with NodeNext
- Double messages in chat:
  - Client must rely on socket `assistant:message` only (this app already does)
- IMAP errors:
  - Verify IMAP host/port, app password, and account IMAP enabled

## License
For personal use; review licensing of any third‑party content (e.g., Sketchfab assets) separately. 