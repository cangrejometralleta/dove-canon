#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "$0")"

verify_node() {
  if ! command -v node >/dev/null 2>&1; then
    echo "❌ Node.js is required (>=20)."
    echo "Install Node.js 20+ and re-run ./build.sh."
    exit 1
  fi
}

check_syntax() {
  for file in bin/dove.mjs src/*.mjs src/ops/*.mjs test/*.mjs; do
    node --check "$file"
  done
}

verify_entrypoint() {
  if [ ! -x bin/dove.mjs ]; then
    echo "❌ bin/dove.mjs is not executable."
    echo "Run: chmod +x cli/bin/dove.mjs"
    exit 1
  fi
}

run_tests() {
  node --test test/*.test.mjs
}

verify_node
check_syntax
verify_entrypoint
run_tests
