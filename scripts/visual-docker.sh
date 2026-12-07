#!/usr/bin/env bash
# 시각 회귀 검사(화면을 찍어 기준 이미지와 비교)를 CI와 같은 Linux 이미지(Playwright 공식 Docker)에서 돌립니다.
# macOS에서 찍으면 글자 그리는 방식이 달라 기준 이미지와 맞지 않기 때문입니다.
# 먼저 bun run build && bun run story:build를 해 둡니다(dist·.histoire/dist는 운영체제와 관계없음).
# 사용: bash scripts/visual-docker.sh                      # 비교
#       bash scripts/visual-docker.sh --update-snapshots   # 기준 이미지 다시 만들기
# 호스트의 node_modules는 건드리지 않도록, 컨테이너의 node_modules·bun·설치 캐시는 호스트의 캐시 폴더
# (VISUAL_CACHE, 기본 ~/.cache/btq-visual)에 둡니다(Docker 가상 머신 디스크를 채우지 않고, 다음 실행에서 다시 받지 않게).

# 오류가 나거나(-e) 없는 변수를 쓰거나(-u) 파이프 중간이 실패하면(pipefail) 바로 멈춥니다.
set -euo pipefail
# 저장소 루트(이 스크립트가 있는 폴더의 위)
root="$(cd "$(dirname "$0")/.." && pwd)"
# 설치된 Playwright 버전. 같은 버전의 Docker 이미지를 써야 브라우저가 맞습니다.
version="$(node -p "require('$root/node_modules/@playwright/test/package.json').version")"
# package.json의 packageManager에 적힌 Bun 버전
bun_version="$(node -p "require('$root/package.json').packageManager.split('@')[1]")"
# 캐시 폴더를 만들고
cache="${VISUAL_CACHE:-$HOME/.cache/btq-visual}"
mkdir -p "$cache/node_modules" "$cache/npm" "$cache/bun"
# 컨테이너를 띄웁니다. --rm 끝나면 지움, --ipc=host 크롬이 메모리를 넉넉히 쓰게, --init 남은 프로세스 정리
# -v 저장소를 /work에 연결하되 node_modules만 캐시 폴더로 덮음, -e 환경 변수(CI 모드, Cypress 실행 파일은 받지 않음)
# 마지막 줄: Bun이 없거나 버전이 다르면 설치 → 의존성 설치 → 시각 회귀 실행($*는 이 스크립트가 받은 인수)
docker run --rm --ipc=host --init \
  -v "$root:/work" -v "$cache/node_modules:/work/node_modules" -v "$cache:/cache" -w /work \
  -e CI=1 -e CYPRESS_INSTALL_BINARY=0 -e E2E_PORT="${E2E_PORT:-4173}" -e npm_config_prefix=/cache/npm -e BUN_INSTALL_CACHE_DIR=/cache/bun \
  "mcr.microsoft.com/playwright:v${version}-noble" \
  bash -c "export PATH=/cache/npm/bin:\$PATH; (command -v bun >/dev/null && [ \"\$(bun --version)\" = ${bun_version} ]) || npm install -g --silent bun@${bun_version}; bun install --frozen-lockfile | tail -1 && bun run test:visual $*"
