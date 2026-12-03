#!/usr/bin/env bash
# Docker 없이 로컬에서 실행한다 (macOS/Linux). 서버 12181, 화면 12171.
#   ./scripts/dev.sh
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/backend"
[ -d .venv ] || python3 -m venv .venv
. .venv/bin/activate
pip install -q -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 12181 --reload --reload-dir "$ROOT/backend" --reload-dir "$ROOT/modules" &
BACK=$!
trap 'kill $BACK 2>/dev/null' EXIT INT TERM
cd "$ROOT/frontend"
[ -d node_modules ] || npm install
npm run dev
