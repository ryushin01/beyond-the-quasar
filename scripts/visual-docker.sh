#!/usr/bin/env bash
# 시각 회귀를 CI와 같은 Linux 이미지(Playwright 공식 Docker)에서 돌립니다. macOS에서 찍으면 글자 렌더링이 달라 기준 이미지가 맞지 않습니다.
# 먼저 `bun run build && bun run story:build`를 해 둡니다(dist·.histoire/dist는 운영체제와 관계없음).
# 사용: bash scripts/visual-docker.sh            # 비교
#       bash scripts/visual-docker.sh --update-snapshots   # 기준 이미지 다시 만들기
# 호스트의 node_modules는 건드리지 않도록 컨테이너의 node_modules·bun·설치 캐시는 호스트의 캐시 폴더(VISUAL_CACHE, 기본 ~/.cache/btq-visual)에 둡니다.
# (Docker 가상 머신 디스크를 채우지 않고, 다음 실행에서 다시 받지 않게)
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
version="$(node -p "require('$root/node_modules/@playwright/test/package.json').version")"
bun_version="$(node -p "require('$root/package.json').packageManager.split('@')[1]")"
cache="${VISUAL_CACHE:-$HOME/.cache/btq-visual}"
mkdir -p "$cache/node_modules" "$cache/npm" "$cache/bun"
docker run --rm --ipc=host --init \
  -v "$root:/work" -v "$cache/node_modules:/work/node_modules" -v "$cache:/cache" -w /work \
  -e CI=1 -e CYPRESS_INSTALL_BINARY=0 -e E2E_PORT="${E2E_PORT:-4173}" -e npm_config_prefix=/cache/npm -e BUN_INSTALL_CACHE_DIR=/cache/bun \
  "mcr.microsoft.com/playwright:v${version}-noble" \
  bash -c "export PATH=/cache/npm/bin:\$PATH; (command -v bun >/dev/null && [ \"\$(bun --version)\" = ${bun_version} ]) || npm install -g --silent bun@${bun_version}; bun install --frozen-lockfile | tail -1 && bun run test:visual $*"
