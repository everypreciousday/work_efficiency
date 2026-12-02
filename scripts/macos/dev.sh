#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

if [ ! -d "node_modules" ]; then
  echo "[1/2] Installing npm dependencies..."
  npm install
fi

echo "[2/2] Starting Tauri dev mode on macOS..."
npm run tauri:dev
