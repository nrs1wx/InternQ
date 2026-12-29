#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [ ! -x backend/.venv/bin/python ]; then
  printf '%s\n' 'Сначала установите зависимости по README.md.'
  exit 1
fi
(
  cd backend
  .venv/bin/python manage.py migrate
)
(
  cd backend
  exec .venv/bin/python manage.py runserver 127.0.0.1:18765 --noreload
) &
backend_pid=$!
trap 'kill "$backend_pid" 2>/dev/null || true' EXIT
cd frontend
frontend_port="${INTERNQ_FRONTEND_PORT:-5173}"
npm run dev -- --port "$frontend_port"
