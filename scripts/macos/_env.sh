#!/usr/bin/env bash
# Shared macOS environment setup & prerequisite checks for Tauri scripts.

# Ensure Homebrew & Cargo binaries are available even in non-login shells
if [ -d "/opt/homebrew/bin" ]; then
  export PATH="/opt/homebrew/bin:$PATH"
fi
if [ -d "/usr/local/bin" ]; then
  export PATH="/usr/local/bin:$PATH"
fi
if [ -f "$HOME/.cargo/env" ]; then
  # shellcheck disable=SC1091
  source "$HOME/.cargo/env"
elif [ -d "$HOME/.cargo/bin" ]; then
  export PATH="$HOME/.cargo/bin:$PATH"
fi

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Error: Node.js / npm is not installed or not in PATH." >&2
  echo "Install via Homebrew: brew install node" >&2
  exit 1
fi

if ! xcode-select -p >/dev/null 2>&1; then
  echo "Error: Xcode Command Line Tools are not installed." >&2
  echo "Run: xcode-select --install" >&2
  exit 1
fi

if ! command -v cargo >/dev/null 2>&1 || ! command -v rustc >/dev/null 2>&1; then
  echo "Error: Rust (cargo) is not installed or not found in PATH." >&2
  echo "" >&2
  echo "macOS에서 Tauri 앱을 빌드하려면 Rust 툴체인이 필요합니다." >&2
  echo "아래 명령어로 Rust를 설치한 뒤 터미널을 다시 열고 실행해주세요:" >&2
  echo "  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh" >&2
  echo "  source \"\$HOME/.cargo/env\"" >&2
  exit 1
fi
