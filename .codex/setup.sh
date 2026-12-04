#!/usr/bin/env bash
# Prepares a fresh Linux container to run and check xmax: Codex cloud's
# "Install script" runs this. It needs internet access, so it installs
# everything up front.
#   bash .codex/setup.sh
set -euo pipefail
cd "$(dirname "$0")/.."

# Node 24 (the image and CI use it; node:sqlite needs it), through nvm when
# the container has it.
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
if [ -s "$NVM_DIR/nvm.sh" ]; then
  # shellcheck disable=SC1091
  . "$NVM_DIR/nvm.sh"
  nvm install 24 >/dev/null
  nvm alias default 24 >/dev/null
  nvm use 24 >/dev/null
fi
node -v | grep -q '^v24' || { echo "xmax needs Node 24, found $(node -v)" >&2; exit 1; }

# bun 1.4.2, the version CI pins, so bun.lock stays the same.
if ! bun --version 2>/dev/null | grep -qx '1.4.2'; then
  npm install -g bun@1.4.2 >/dev/null
fi
hash -r

bun install --frozen-lockfile

# Chromium for `bun run shots`, matched to the playwright-core in bun.lock.
node_modules/.bin/playwright-core install --with-deps chromium

echo "xmax is ready: bun run dev, then bun run seed and bun run shots"
