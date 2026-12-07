// 지구 가까이 지나가는 소행성 목록을 받아 앱이 읽는 스냅샷 파일로 저장합니다.
// NASA/JPL의 SBDB Close Approach Data API에서 앞으로 60일 안에 0.05 AU(약 750만 km) 안으로 오는 천체를 받습니다.
// 이 API는 브라우저에서 바로 부를 수 없어(CORS 헤더 없음) 궤도 자료처럼 주간 GitHub Actions가 대신 받습니다.
// 사용: bun run data:neo

import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// 요청 주소. dist-max 거리 한도(AU), date-min/max 기간(지금 ~ +60일), sort 날짜순, fullname 정식 이름 포함
export const API = 'https://ssd-api.jpl.nasa.gov/cad.api?dist-max=0.05&date-min=now&date-max=%2B60&sort=date&fullname=true'
// 저장할 파일
const OUTPUT = 'public/data/neo-snapshot.json'
// 율리우스일(JD: 천문학에서 쓰는 날짜 세기)을 Unix 시각으로 바꿀 때의 기준. 1970-01-01T00:00Z = JD 2440587.5
const JD_UNIX_EPOCH = 2_440_587.5
// API의 jd는 TDB(역학시) 기준입니다. UTC로 바꾸려면 TT−UTC(= 32.184초 + 윤초 37초, 2017년 이후 그대로)를 뺍니다.
// TDB와 TT의 차이(최대 0.002초)는 초 단위 반올림에 묻힙니다. 윤초가 새로 생기면 이 값을 고칩니다.
export const TT_MINUS_UTC_S = 69.184

// count가 실제 0(숫자 0 또는 글자 "0")인지. null이나 빈 글자는 Number()가 0으로 바꾸므로 따로 막습니다.
const isZeroCount = (count) => count === 0 || count === '0'

// API 응답(fields 열 이름 + data 행들)을 앱이 쓰는 접근 목록으로 바꿉니다. 형식이 다르면 예외를 던집니다.
export function toApproaches(response) {
  // 맞는 접근이 없으면 API는 fields·data 없이 count 0만 돌려줍니다.
  if (response && isZeroCount(response.count) && response.data === undefined) return []
  // 그 밖에 형식이 다르면 저장하지 않도록 오류를 냅니다.
  if (!response || !Array.isArray(response.fields) || !Array.isArray(response.data)) throw new Error('응답 형식이 다릅니다')
  // 열 이름 → 몇 번째 열인지. 응답의 열 순서가 바뀌어도 이름으로 찾습니다.
  const index = Object.fromEntries(response.fields.map((field, i) => [field, i]))
  // 꼭 필요한 열(이름·시각·거리·속도·밝기)이 있는지 확인합니다.
  for (const field of ['des', 'jd', 'dist', 'v_rel', 'h']) {
    if (!(field in index)) throw new Error(`필드가 없습니다: ${field}`)
  }
  // 빈 값은 null로, 나머지는 숫자로
  const number = (value) => (value === null || value === undefined || value === '' ? null : Number(value))
  return (
    response.data
      .map((row) => {
        const jd = number(row[index.jd])
        return {
          // 임시 이름(예: 2024 AB)과 정식 이름
          designation: String(row[index.des]),
          name: index.fullname === undefined ? String(row[index.des]) : String(row[index.fullname]).trim(),
          // TDB → UTC로 바꾸고, 율리우스일을 바꿀 때 생기는 부동소수점 오차(1ms 안팎)는 초 단위 반올림으로 없앱니다.
          date:
            jd === null
              ? null
              : new Date(Math.round(((jd - JD_UNIX_EPOCH) * 86_400_000 - TT_MINUS_UTC_S * 1000) / 1000) * 1000).toISOString(),
          // 가장 가까울 때의 거리(AU), 상대 속도(km/s), 절대 등급(밝기: 작을수록 큰 천체)
          distanceAu: number(row[index.dist]),
          velocityKmS: number(row[index.v_rel]),
          absoluteMagnitude: number(row[index.h]),
        }
      })
      // 시각·거리·속도가 온전한 것만 남깁니다.
      .filter((item) => item.date !== null && Number.isFinite(item.distanceAu) && Number.isFinite(item.velocityKmS))
  )
}

// 저장하면 안 되는 이유를 돌려줍니다. 문제가 없으면 null(앞으로 60일에 가까이 오는 천체가 없을 수도 있어 0건은 허용)
export function findNeoProblem(response, approaches) {
  // 응답이 정말 이 API의 것인지 서명으로 확인합니다.
  if (!response?.signature?.source?.includes('Close Approach')) return '서명이 다릅니다'
  // 응답이 알려 준 건수(숫자 또는 숫자 글자)
  const count =
    typeof response.count === 'number' || (typeof response.count === 'string' && response.count.trim() !== '')
      ? Number(response.count)
      : Number.NaN
  // 건수가 우리가 읽은 수와 다르면 일부를 잃은 것이므로 저장하지 않습니다.
  if (count !== approaches.length) return `건수가 맞지 않습니다: ${response.count} / ${approaches.length}`
  return null
}

// 받기 → 바꾸기 → 확인 → 저장
async function main() {
  const response = await fetch(API)
  // 실패하면 기존 스냅샷을 그대로 두고, 종료 코드 1로 끝내 Actions가 실패를 알게 합니다.
  if (!response.ok) {
    console.error(`기존 스냅샷을 유지합니다: ${response.status}`)
    process.exit(1)
  }
  const body = await response.json()
  const approaches = toApproaches(body)
  const problem = findNeoProblem(body, approaches)
  if (problem) {
    console.error(`기존 스냅샷을 유지합니다: ${problem}`)
    process.exit(1)
  }
  // 이 파일 위치에서 저장소 루트를 구합니다(어느 폴더에서 실행하든 같은 곳에 저장).
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  // 받은 시각·출처와 함께 보기 좋게 들여쓴 JSON으로 저장합니다.
  await writeFile(
    path.join(root, OUTPUT),
    `${JSON.stringify({ fetchedAt: new Date().toISOString(), source: body.signature.source, approaches }, null, 2)}\n`,
  )
  console.log(`근접 접근 ${approaches.length}건을 저장했습니다.`)
}

// 직접 실행했을 때만 받습니다. 테스트가 위 함수들을 import할 때는 요청하지 않습니다.
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main()
