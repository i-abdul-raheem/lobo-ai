#!/usr/bin/env bash
set -euo pipefail

# Resolve project root
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_DIR="$ROOT_DIR/logs"
mkdir -p "$LOG_DIR"

info()  { echo -e "[\033[1;34mINFO\033[0m] $*"; }
warn()  { echo -e "[\033[1;33mWARN\033[0m] $*"; }
error() { echo -e "[\033[1;31mERR \033[0m] $*"; }

# Read OLLAMA settings from env or server/.env
OLLAMA_BASE_URL_DEFAULT="http://localhost:11434"
OLLAMA_BASE_URL="${OLLAMA_BASE_URL:-$OLLAMA_BASE_URL_DEFAULT}"
MODEL="${OLLAMA_MODEL:-}"
if [[ -z "$MODEL" && -f "$ROOT_DIR/server/.env" ]]; then
  # shellcheck disable=SC2046
  MODEL=$(grep -E '^\s*OLLAMA_MODEL\s*=' "$ROOT_DIR/server/.env" | tail -n1 | cut -d'=' -f2- | tr -d '"' | tr -d "'" | xargs || true)
fi
if [[ -z "$MODEL" ]]; then
  MODEL="llama3.1:8b"
fi

start_ollama() {
  if ! command -v ollama >/dev/null 2>&1; then
    warn "ollama CLI not found. Skipping model server startup. Install from https://ollama.com/download"
    return 0
  fi

  local status
  status=$(curl -s -o /dev/null -w "%{http_code}" "$OLLAMA_BASE_URL/api/tags" || true)
  if [[ "$status" == "200" ]]; then
    info "Ollama already running at $OLLAMA_BASE_URL"
  else
    info "Starting Ollama... (logs: $LOG_DIR/ollama.log)"
    nohup ollama serve >>"$LOG_DIR/ollama.log" 2>&1 &
    local tries=0
    until curl -s -o /dev/null -w "%{http_code}" "$OLLAMA_BASE_URL/api/tags" | grep -qE '^(200|204)$'; do
      sleep 1
      tries=$((tries+1))
      if [[ $tries -ge 30 ]]; then
        warn "Ollama did not become ready within 30s; continuing anyway"
        break
      fi
    done
  fi

  if command -v ollama >/dev/null 2>&1; then
    if ! ollama list | awk '{print $1}' | grep -qx "$MODEL"; then
      info "Pulling model $MODEL ... this may take a while"
      ollama pull "$MODEL" || warn "Failed to pull $MODEL; ensure the model exists"
    else
      info "Model $MODEL already present"
    fi
  fi
}

start_server() {
  info "Starting backend (server)... (logs: $LOG_DIR/server.log)"
  cd "$ROOT_DIR/server"
  if [[ ! -d node_modules ]]; then
    info "Installing server dependencies"
    npm install --silent
  fi
  nohup npm run dev >>"$LOG_DIR/server.log" 2>&1 &
}

start_web() {
  info "Starting frontend (web)... (logs: $LOG_DIR/web.log)"
  cd "$ROOT_DIR/web"
  if [[ ! -d node_modules ]]; then
    info "Installing web dependencies"
    npm install --silent
  fi
  nohup npm run dev -- --port 5173 >>"$LOG_DIR/web.log" 2>&1 &
}

info "Project root: $ROOT_DIR"
start_ollama || true
start_server
start_web

info "All services started."
info "- Ollama: $OLLAMA_BASE_URL (model: $MODEL)"
info "- Backend: http://localhost:4000 (see $LOG_DIR/server.log)"
info "- Frontend: http://localhost:5173 (see $LOG_DIR/web.log)" 