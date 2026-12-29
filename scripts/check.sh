#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
(
  cd backend
  .venv/bin/python -m pytest
  .venv/bin/ruff check .
)
(
  cd frontend
  npm run lint
  npm run test
  npm run build
)
