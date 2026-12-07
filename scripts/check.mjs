// CI와 같은 검사를 명령 하나로 돌리는 스크립트입니다. CI(.github/workflows/ci.yml)도 단계 이름을 넘겨 이 파일을 부르므로,
// "내 컴퓨터에서는 통과했는데 CI에서 실패"하는 일이 줄어듭니다.
// 사용: bun run check                 # 모든 단계를 차례로(로컬)
//       bun run check static build    # 고른 단계만
// 단계: static(서식·린트·CSS 린트·타입·단위 테스트와 커버리지) → build(빌드·Histoire·번들 예산) → e2e → visual → lighthouse → component
// 환경 변수: E2E_SHARD=1/2(E2E 나누어 돌리기), LHCI_PROFILE=desktop|mobile, LHCI_URLS=/,/catalog(데스크톱 주소 나누기),
//            E2E_PORT(로컬에서 4173이 쓰이고 있을 때 E2E 포트)

// spawnSync: 다른 프로그램을 실행하고 끝날 때까지 기다립니다.
import { spawnSync } from 'node:child_process'
// appendFileSync: 파일 끝에 글자를 덧붙입니다(CI 요약에 표를 쓸 때).
import { appendFileSync } from 'node:fs'

import { coverageMarkdown } from './coverage-summary.mjs'

// CI 환경(GitHub Actions)인지. Actions는 CI=true를 넣어 줍니다.
const CI = Boolean(process.env.CI)

// 명령 하나를 실행합니다. 실패하면(종료 코드가 0이 아니면) 그 자리에서 전체를 멈춥니다.
function run(command, args, env = {}) {
  // 지금 무엇을 돌리는지 터미널처럼 보여 줍니다.
  console.log(`\n$ ${[command, ...args].join(' ')}`)
  // stdio: 'inherit' → 그 명령의 출력을 이 터미널에 그대로 보여 줍니다. env는 기존 환경 변수에 덧붙입니다.
  const result = spawnSync(command, args, { stdio: 'inherit', env: { ...process.env, ...env } })
  if (result.status !== 0) {
    console.error(`\n실패: ${[command, ...args].join(' ')} (종료 코드 ${result.status ?? result.signal})`)
    // 같은 종료 코드로 끝내 CI가 실패로 알게 합니다.
    process.exit(result.status ?? 1)
  }
}

// package.json의 스크립트를 돌리는 줄임말: bun('lint') → bun run lint
const bun = (...args) => run('bun', ['run', ...args])

// Lighthouse(성능·품질 점수)를 돌립니다. 기준(lighthouserc*.json)은 그대로 쓰고,
// 로컬에서는 결과를 공개 저장소에 올리지 않고 파일로만 남깁니다.
function lighthouse(config) {
  const args = ['lhci', 'autorun']
  // 설정 파일을 넘기면 그것을 씁니다(모바일용).
  if (config) args.push(`--config=${config}`)
  // CI가 아니면 결과를 .lighthouseci/reports 폴더에만 둡니다.
  if (!CI) args.push('--upload.target=filesystem', '--upload.outputDir=.lighthouseci/reports')
  // 데스크톱 주소를 CI 작업 여러 개로 나눌 때, 이 작업이 맡은 주소만 잽니다(주소별 기준은 assertMatrix가 그대로 적용).
  if (!config && process.env.LHCI_URLS)
    for (const path of process.env.LHCI_URLS.split(',')) args.push(`--collect.url=http://localhost:4173${path}`)
  run('bunx', args)
}

// 단계 이름 → 그 단계가 하는 일. 객체에 적은 순서가 곧 실행 순서입니다.
const STAGES = {
  // 정적 검사: 서식, 린트, CSS 린트, 타입, 단위 테스트(커버리지 포함)
  static() {
    bun('format:check')
    bun('lint')
    bun('lint:css')
    bun('typecheck')
    bun('test:coverage')
    // 커버리지를 마크다운 표로 만들어 터미널에 찍고, CI라면 실행 요약 화면에도 씁니다.
    const summary = coverageMarkdown()
    console.log(`\n${summary}`)
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`)
  },
  // 빌드: 앱 빌드, 컴포넌트 문서(Histoire) 빌드, 번들 크기 예산 확인
  build() {
    bun('build')
    bun('story:build')
    bun('size')
  },
  // E2E: 빌드한 앱을 실제 브라우저(Playwright)로 검사합니다. E2E_SHARD가 있으면 나눈 몫만 돌립니다.
  e2e() {
    const shard = process.env.E2E_SHARD
    run('bunx', ['playwright', 'test', ...(shard ? [`--shard=${shard}`] : [])])
  },
  // 시각 회귀: 화면을 찍어 기준 이미지와 비교합니다.
  // Linux에서 그린 것이어야 기준 이미지와 맞으므로, CI 밖에서는 Docker로 돌립니다.
  visual() {
    if (CI) bun('test:visual')
    else run('bash', ['scripts/visual-docker.sh'])
  },
  // LHCI_PROFILE=desktop|mobile이면 그것만(CI는 작업을 나눔), 없으면 둘 다 돌립니다.
  lighthouse() {
    const profile = process.env.LHCI_PROFILE
    if (profile !== 'mobile') lighthouse()
    // 모바일(느린 4G, CPU 4배 느림)은 기준선을 쌓는 중이라 경고만 남깁니다.
    if (profile !== 'desktop') lighthouse('lighthouserc.mobile.json')
  },
  // 컴포넌트: 캔버스·WebGL 컴포넌트를 실제 브라우저(Cypress)에서 확인합니다.
  // bun은 패키지의 설치 스크립트를 돌리지 않으므로 Cypress 실행 파일을 따로 받습니다.
  component() {
    run('bunx', ['cypress', 'install'])
    bun('test:component')
  },
}

// 명령줄 인수에서 단계 이름을 읽습니다(앞의 두 개는 node와 이 파일의 경로).
const requested = process.argv.slice(2)
// 모르는 단계 이름이 있으면 가능한 이름을 알려 주고 끝냅니다.
const unknown = requested.filter((name) => !(name in STAGES))
if (unknown.length) {
  console.error(`모르는 단계: ${unknown.join(', ')} (가능: ${Object.keys(STAGES).join(', ')})`)
  process.exit(2)
}
// 고른 단계만, 고르지 않았으면 모든 단계를 차례로 돌립니다.
for (const name of requested.length ? requested : Object.keys(STAGES)) {
  console.log(`\n=== ${name} ===`)
  STAGES[name]()
}
