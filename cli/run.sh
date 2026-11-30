#!/usr/bin/env bash
set -euo pipefail

DOVE_CALLER_DIR="${DOVE_CALLER_DIR:-$PWD}"
export DOVE_CALLER_DIR

cd -- "$(dirname -- "$0")"

verify_node() {
  if ! command -v node >/dev/null 2>&1; then
    echo "❌ Node.js is required (>=20)."
    echo "Install Node.js 20+ and re-run ./run.sh."
    exit 1
  fi
}

start_cli() {
  exec node bin/dove.mjs "$@"
}

verify_node
start_cli "$@"
