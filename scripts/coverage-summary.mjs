// Vitest 커버리지 결과(coverage/coverage-summary.json)를 마크다운 표로 바꿉니다.
// CI는 이 표를 실행 요약($GITHUB_STEP_SUMMARY)에 써서, 로그를 뒤지지 않고도 수치를 보게 합니다.

import { readFileSync } from 'node:fs'
import path from 'node:path'

// 커버리지의 네 가지 지표: 줄, 문장, 분기(if의 갈래), 함수
const METRICS = ['lines', 'statements', 'branches', 'functions']
// 따로 집계할 묶음. vite.config.ts의 coverage.thresholds와 같은 범위입니다(계산 로직은 기준이 80%).
const GROUPS = [
  { label: '로직: `src/entities/*/lib`', test: (file) => /^src\/entities\/[^/]+\/lib\//.test(file) },
  { label: '로직: `src/shared/api`', test: (file) => file.startsWith('src/shared/api/') },
]

// 백분율. 대상이 하나도 없으면 100%로 칩니다.
const pct = (covered, total) => (total ? (100 * covered) / total : 100)

// 커버리지 요약 파일을 읽어 마크다운 표(글자)를 돌려줍니다.
export function coverageMarkdown(file = 'coverage/coverage-summary.json') {
  const summary = JSON.parse(readFileSync(file, 'utf8'))
  // 첫 줄은 전체 합계
  const rows = [['전체', summary.total]]
  for (const group of GROUPS) {
    // 묶음마다 지표별 합계를 0에서 시작합니다.
    const sum = Object.fromEntries(METRICS.map((metric) => [metric, { covered: 0, total: 0 }]))
    for (const [name, value] of Object.entries(summary)) {
      // 파일 경로를 저장소 기준 상대 경로(/ 구분)로 바꿔 묶음에 드는지 봅니다. 윈도의 \\ 구분자도 맞춥니다.
      if (name === 'total' || !group.test(path.relative(process.cwd(), name).split(path.sep).join('/'))) continue
      for (const metric of METRICS) {
        sum[metric].covered += value[metric].covered
        sum[metric].total += value[metric].total
      }
    }
    // 합계를 백분율로 바꿔 한 줄을 더합니다.
    rows.push([group.label, Object.fromEntries(METRICS.map((metric) => [metric, { pct: pct(sum[metric].covered, sum[metric].total) }]))])
  }
  // 표의 제목 줄과 정렬 줄(---: 은 오른쪽 정렬)
  const lines = ['### 단위 테스트 커버리지 (Vitest v8)', '', '| 범위 | 줄 | 문장 | 분기 | 함수 |', '|---|---:|---:|---:|---:|']
  // 줄마다 지표 네 개를 소수 첫째 자리까지 적습니다.
  for (const [label, value] of rows) lines.push(`| ${label} | ${METRICS.map((metric) => `${value[metric].pct.toFixed(1)}%`).join(' | ')} |`)
  return lines.join('\n')
}

// 이 파일을 직접 실행했을 때만(다른 파일이 import한 것이 아닐 때) 표를 찍습니다.
if (import.meta.url === `file://${process.argv[1]}`) console.log(coverageMarkdown(process.argv[2]))
