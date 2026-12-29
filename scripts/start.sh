#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [ ! -x backend/.venv/bin/python ]; then
  printf '%s\n' 'Сначала установите зависимости по README.md.'
  exit 1
fi
if [ -f backend/.env ]; then
  set -a
  source backend/.env
  set +a
fi
(
  cd backend
  .venv/bin/python manage.py migrate
  .venv/bin/python manage.py seed_demo
)
(
  cd backend
  exec .venv/bin/python manage.py runserver 127.0.0.1:18765 --noreload
) &
backend_pid=$!
trap 'kill "$backend_pid" 2>/dev/null || true' EXIT
cd frontend
npm run dev
