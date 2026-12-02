#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
# shellcheck disable=SC1091
source "$SCRIPT_DIR/_env.sh"

cd "$REPO_ROOT"

APP_NAME="Work Efficiency"
APP_BUNDLE="$REPO_ROOT/src-tauri/target/release/bundle/macos/${APP_NAME}.app"

if [ ! -d "node_modules" ]; then
  echo "[1/3] Installing npm dependencies..."
  npm install
fi

echo "[2/3] Building macOS .app bundle..."
npm run tauri:build -- --bundles app

if [ ! -d "$APP_BUNDLE" ]; then
  echo "Error: Built app bundle not found at: $APP_BUNDLE" >&2
  exit 1
fi

echo "[3/3] Launching ${APP_NAME}.app..."
open "$APP_BUNDLE"
