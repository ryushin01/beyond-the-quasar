// Vitest 커버리지(coverage/coverage-summary.json)를 마크다운 표로 만듭니다. CI는 이 표를 $GITHUB_STEP_SUMMARY에 씁니다.
import { readFileSync } from 'node:fs'
import path from 'node:path'

const METRICS = ['lines', 'statements', 'branches', 'functions']
/** vite.config.ts의 coverage.thresholds와 같은 묶음 */
const GROUPS = [
  { label: '로직: `src/entities/*/lib`', test: (file) => /^src\/entities\/[^/]+\/lib\//.test(file) },
  { label: '로직: `src/shared/api`', test: (file) => file.startsWith('src/shared/api/') },
]

const pct = (covered, total) => (total ? (100 * covered) / total : 100)

export function coverageMarkdown(file = 'coverage/coverage-summary.json') {
  const summary = JSON.parse(readFileSync(file, 'utf8'))
  const rows = [['전체', summary.total]]
  for (const group of GROUPS) {
    const sum = Object.fromEntries(METRICS.map((metric) => [metric, { covered: 0, total: 0 }]))
    for (const [name, value] of Object.entries(summary)) {
      if (name === 'total' || !group.test(path.relative(process.cwd(), name).split(path.sep).join('/'))) continue
      for (const metric of METRICS) {
        sum[metric].covered += value[metric].covered
        sum[metric].total += value[metric].total
      }
    }
    rows.push([group.label, Object.fromEntries(METRICS.map((metric) => [metric, { pct: pct(sum[metric].covered, sum[metric].total) }]))])
  }
  const lines = ['### 단위 테스트 커버리지 (Vitest v8)', '', '| 범위 | 줄 | 문장 | 분기 | 함수 |', '|---|---:|---:|---:|---:|']
  for (const [label, value] of rows) lines.push(`| ${label} | ${METRICS.map((metric) => `${value[metric].pct.toFixed(1)}%`).join(' | ')} |`)
  return lines.join('\n')
}

if (import.meta.url === `file://${process.argv[1]}`) console.log(coverageMarkdown(process.argv[2]))
