#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v npm >/dev/null || ! command -v node >/dev/null; then
  echo "请先安装 Node.js 24（含 npm）。"
  exit 1
fi
if ! xcrun --find swiftc >/dev/null; then
  echo "请先运行 xcode-select --install 安装开发工具。"
  exit 1
fi
npm ci --no-audit --no-fund --registry=https://registry.npmjs.org
npm test
npm run dist:mac
for image in release/*.dmg; do hdiutil verify "$image"; done
open release
