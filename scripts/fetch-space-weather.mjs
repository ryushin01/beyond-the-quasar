// 우주 기상(태양 활동이 지구에 주는 영향) 자료를 받아 스냅샷 파일로 저장합니다.
// 앱은 평소 NOAA 우주기상예보센터(SWPC)에 직접 묻지만, 닿지 못할 때(오프라인·차단·시간 초과) 이 스냅샷을 대신 보여 줍니다.
// NOAA 자료는 미국 정부 저작물이라 저작권 제한이 없습니다(출처 표시: NOAA SWPC).
// 사용: bun run data:space-weather

import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// 등급(R 전파 장애, S 태양 복사, G 지자기 폭풍)과 Kp 지수(지자기 교란 정도 0~9) 주소
export const SCALES_URL = 'https://services.swpc.noaa.gov/products/noaa-scales.json'
export const KP_URL = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json'
// 저장할 파일
const OUTPUT = 'public/data/space-weather-snapshot.json'
// 스냅샷 크기를 줄이려고 Kp는 최근 24시간(3시간 간격 8개)만 남깁니다. 화면도 이만큼만 그립니다.
const KP_SAMPLES = 8

// 배열이 아닌 일반 객체인지
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value)

// 저장하면 안 되는 이유를 돌려줍니다. 문제가 없으면 null
export function findSpaceWeatherProblem(scales, kp) {
  // 등급 응답은 '0'(현재) 키가 있는 객체, Kp 응답은 비어 있지 않은 배열이어야 합니다.
  if (!isObject(scales) || !isObject(scales['0'])) return '등급 응답 형식이 다릅니다'
  if (!Array.isArray(kp) || kp.length === 0) return 'Kp 응답 형식이 다릅니다'
  return null
}

// JSON을 받습니다. 응답 코드가 실패면 오류를 던집니다.
async function getJson(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  return response.json()
}

// 두 자료를 받아 확인한 뒤 저장
async function main() {
  let scales
  let kp
  try {
    // 두 요청을 동시에 보냅니다. 줄 맨 앞의 ; 는 앞줄과 이어 읽히지 않게 하는 표시입니다(세미콜론 없는 서식).
    ;[scales, kp] = await Promise.all([getJson(SCALES_URL), getJson(KP_URL)])
    // 받지 못하면 기존 스냅샷을 그대로 두고 실패로 끝냅니다.
  } catch (error) {
    console.error(`기존 스냅샷을 유지합니다: ${error instanceof Error ? error.message : error}`)
    process.exit(1)
  }
  const problem = findSpaceWeatherProblem(scales, kp)
  if (problem) {
    console.error(`기존 스냅샷을 유지합니다: ${problem}`)
    process.exit(1)
  }
  // 이 파일 위치에서 저장소 루트를 구합니다.
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  // 받은 시각·출처와 함께 저장합니다. Kp는 뒤에서 8개만(slice(-8)).
  await writeFile(
    path.join(root, OUTPUT),
    `${JSON.stringify({ fetchedAt: new Date().toISOString(), source: 'NOAA SWPC', scales, kp: kp.slice(-KP_SAMPLES) }, null, 2)}\n`,
  )
  console.log('우주 기상 스냅샷을 저장했습니다.')
}

// 직접 실행했을 때만 받습니다(테스트가 import할 때는 요청하지 않음).
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main()
