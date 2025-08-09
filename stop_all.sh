#!/usr/bin/env bash
set -euo pipefail

info()  { echo -e "[\033[1;34mINFO\033[0m] $*"; }
warn()  { echo -e "[\033[1;33mWARN\033[0m] $*"; }

kill_by_port() {
  local port="$1"
  local pids
  pids=$(lsof -t -i tcp:"$port" || true)
  if [[ -n "$pids" ]]; then
    info "Stopping processes on port $port: $pids"
    kill -15 $pids 2>/dev/null || true
    sleep 1
    # Force if still alive
    pids=$(lsof -t -i tcp:"$port" || true)
    if [[ -n "$pids" ]]; then
      warn "Forcing stop on port $port: $pids"
      kill -9 $pids 2>/dev/null || true
    fi
  else
    info "No process found on port $port"
  fi
}

stop_ollama() {
  # Gracefully stop runner(s) then server
  if command -v ollama >/dev/null 2>&1; then
    ollama ps >/dev/null 2>&1 && ollama stop all >/dev/null 2>&1 || true
  fi
  # Kill serve process (may run on a different port if configured)
  if pgrep -f "ollama serve" >/dev/null 2>&1; then
    info "Stopping ollama serve"
    pkill -f "ollama serve" || true
  fi
  # Default port cleanup
  kill_by_port 11434
}

# Default ports used in this project
BACKEND_PORT=${PORT:-4000}
FRONTEND_PORT=5173

stop_ollama
kill_by_port "$BACKEND_PORT"
kill_by_port "$FRONTEND_PORT"

info "All services attempted to stop." 