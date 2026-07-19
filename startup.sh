#!/bin/bash
set -euo pipefail

export PATH=/opt/venv/bin:$PATH

cd /app/backend
uvicorn app.main:app --host 0.0.0.0 --port 9412 > /tmp/backend.log 2>&1 &
BACKEND_PID=$!

cd /app/frontend
npm run dev -- --host 0.0.0.0 --port 7046 > /tmp/frontend.log 2>&1 &
FRONTEND_PID=$!

cleanup() {
  kill $BACKEND_PID $FRONTEND_PID 2>/dev/null || true
}
trap cleanup EXIT

while kill -0 $BACKEND_PID 2>/dev/null && kill -0 $FRONTEND_PID 2>/dev/null; do
  sleep 5
done

wait $BACKEND_PID || true
wait $FRONTEND_PID || true
