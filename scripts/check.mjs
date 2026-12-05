// CI와 같은 검사를 한 명령으로 돌립니다. CI(.github/workflows/ci.yml)도 단계 이름을 넘겨 이 스크립트를 부릅니다.
// 사용: bun run check                 # 모든 단계를 차례로(로컬)
//       bun run check static build    # 고른 단계만
// 단계: static(서식·린트·CSS 린트·타입·단위 테스트와 커버리지) → build(빌드·Histoire·번들 예산) → e2e → visual → lighthouse → component
// 환경 변수: E2E_SHARD=1/2(E2E 나누어 돌리기), LHCI_PROFILE=desktop|mobile, LHCI_URLS=/,/catalog(데스크톱 주소 나누기),
//            E2E_PORT(로컬에서 4173이 쓰이고 있을 때 E2E 포트)
import { spawnSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'

import { coverageMarkdown } from './coverage-summary.mjs'

const CI = Boolean(process.env.CI)

function run(command, args, env = {}) {
  console.log(`\n$ ${[command, ...args].join(' ')}`)
  const result = spawnSync(command, args, { stdio: 'inherit', env: { ...process.env, ...env } })
  if (result.status !== 0) {
    console.error(`\n실패: ${[command, ...args].join(' ')} (종료 코드 ${result.status ?? result.signal})`)
    process.exit(result.status ?? 1)
  }
}

const bun = (...args) => run('bun', ['run', ...args])

/** Lighthouse: 로컬에서는 결과를 공개 저장소에 올리지 않고 파일로만 남깁니다. 기준(lighthouserc*.json)은 그대로 씁니다. */
function lighthouse(config) {
  const args = ['lhci', 'autorun']
  if (config) args.push(`--config=${config}`)
  if (!CI) args.push('--upload.target=filesystem', '--upload.outputDir=.lighthouseci/reports')
  // 데스크톱 주소를 CI 작업 여러 개로 나눌 때 그 작업이 맡은 주소만 잽니다(주소별 기준은 assertMatrix가 그대로 적용).
  if (!config && process.env.LHCI_URLS)
    for (const path of process.env.LHCI_URLS.split(',')) args.push(`--collect.url=http://localhost:4173${path}`)
  run('bunx', args)
}

const STAGES = {
  static() {
    bun('format:check')
    bun('lint')
    bun('lint:css')
    bun('typecheck')
    bun('test:coverage')
    const summary = coverageMarkdown()
    console.log(`\n${summary}`)
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`)
  },
  build() {
    bun('build')
    bun('story:build')
    bun('size')
  },
  e2e() {
    const shard = process.env.E2E_SHARD
    run('bunx', ['playwright', 'test', ...(shard ? [`--shard=${shard}`] : [])])
  },
  // Linux 렌더링이어야 기준 이미지와 맞으므로, CI 밖에서는 Docker로 돌립니다.
  visual() {
    if (CI) bun('test:visual')
    else run('bash', ['scripts/visual-docker.sh'])
  },
  // LHCI_PROFILE=desktop|mobile이면 그것만(CI는 작업을 나눔), 없으면 둘 다.
  lighthouse() {
    const profile = process.env.LHCI_PROFILE
    if (profile !== 'mobile') lighthouse()
    // 모바일(느린 4G, CPU 4배 느림)은 기준선을 쌓는 중이라 경고만 남깁니다.
    if (profile !== 'desktop') lighthouse('lighthouserc.mobile.json')
  },
  // 캔버스·WebGL 컴포넌트를 실제 브라우저에서 확인합니다. bun은 설치 스크립트를 돌리지 않으므로 실행 파일을 따로 받습니다.
  component() {
    run('bunx', ['cypress', 'install'])
    bun('test:component')
  },
}

const requested = process.argv.slice(2)
const unknown = requested.filter((name) => !(name in STAGES))
if (unknown.length) {
  console.error(`모르는 단계: ${unknown.join(', ')} (가능: ${Object.keys(STAGES).join(', ')})`)
  process.exit(2)
}
for (const name of requested.length ? requested : Object.keys(STAGES)) {
  console.log(`\n=== ${name} ===`)
  STAGES[name]()
}
