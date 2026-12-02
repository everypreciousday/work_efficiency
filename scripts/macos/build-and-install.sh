#!/usr/bin/env bash
set -euo pipefail

# Builds Work Efficiency.app and installs/registers it into /Applications or ~/Applications.
# Usage:
#   ./scripts/macos/build-and-install.sh [--user | --system] [--dmg] [--no-launch]

INSTALL_MODE="auto"   # auto | user | system
INCLUDE_DMG=false
NO_LAUNCH=false

for arg in "$@"; do
  case "$arg" in
    --user)
      INSTALL_MODE="user"
      ;;
    --system)
      INSTALL_MODE="system"
      ;;
    --dmg)
      INCLUDE_DMG=true
      ;;
    --no-launch)
      NO_LAUNCH=true
      ;;
    -h|--help)
      echo "Usage: $0 [--user | --system] [--dmg] [--no-launch]"
      echo "  --user       Install to ~/Applications (no admin rights required)"
      echo "  --system     Install to /Applications (uses sudo if needed)"
      echo "  --dmg        Also build a distributable .dmg image"
      echo "  --no-launch  Do not launch the app after installation"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
# shellcheck disable=SC1091
source "$SCRIPT_DIR/_env.sh"

cd "$REPO_ROOT"

APP_NAME="Work Efficiency"
SOURCE_APP="$REPO_ROOT/src-tauri/target/release/bundle/macos/${APP_NAME}.app"

if [ ! -d "node_modules" ]; then
  echo "[1/4] Installing npm dependencies..."
  npm install
fi

if [ "$INCLUDE_DMG" = true ]; then
  echo "[2/4] Building macOS .app and .dmg bundles..."
  npm run tauri:build -- --bundles app,dmg
else
  echo "[2/4] Building macOS .app bundle..."
  npm run tauri:build -- --bundles app
fi

if [ ! -d "$SOURCE_APP" ]; then
  echo "Error: Built app bundle not found at: $SOURCE_APP" >&2
  exit 1
fi

# Determine install destination (company Macs often restrict /Applications)
if [ "$INSTALL_MODE" = "user" ]; then
  TARGET_DIR="$HOME/Applications"
elif [ "$INSTALL_MODE" = "system" ]; then
  TARGET_DIR="/Applications"
else
  if [ -w "/Applications" ]; then
    TARGET_DIR="/Applications"
  else
    TARGET_DIR="$HOME/Applications"
  fi
fi

TARGET_APP="${TARGET_DIR}/${APP_NAME}.app"

echo "[3/4] Registering ${APP_NAME}.app -> ${TARGET_APP}"

# Gracefully quit existing running instance if any
if pgrep -x "work_efficiency" >/dev/null 2>&1; then
  osascript -e "tell application \"${APP_NAME}\" to quit" >/dev/null 2>&1 || true
  sleep 1
  pkill -x "work_efficiency" >/dev/null 2>&1 || true
fi

if [ "$TARGET_DIR" = "/Applications" ] && [ ! -w "/Applications" ]; then
  sudo rm -rf "$TARGET_APP"
  sudo ditto "$SOURCE_APP" "$TARGET_APP"
  sudo xattr -dr com.apple.quarantine "$TARGET_APP" 2>/dev/null || true
else
  mkdir -p "$TARGET_DIR"
  rm -rf "$TARGET_APP"
  ditto "$SOURCE_APP" "$TARGET_APP"
  xattr -dr com.apple.quarantine "$TARGET_APP" 2>/dev/null || true
fi

# Refresh LaunchServices database so Spotlight / Launchpad immediately recognizes the app
LSREGISTER="/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"
if [ -x "$LSREGISTER" ]; then
  "$LSREGISTER" -f "$TARGET_APP" >/dev/null 2>&1 || true
fi

echo "[4/4] Installed successfully at: ${TARGET_APP}"

if [ "$NO_LAUNCH" = false ]; then
  echo "      Launching ${APP_NAME}..."
  open "$TARGET_APP"
fi
