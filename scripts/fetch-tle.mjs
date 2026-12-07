// 위성 궤도 자료(TLE)를 받아 앱이 읽는 스냅샷 파일로 저장합니다.
// CelesTrak 공개 카탈로그의 GP(궤도 요소)와 SATCAT(위성 목록: 소유국·발사일 등)에서 받습니다.
// 사용: bun run data:tle  (CelesTrak 이용 규칙에 맞게 필요할 때만 실행합니다. 앱은 실행 중에 CelesTrak을 부르지 않습니다.)

import { writeFile } from 'node:fs/promises'

import { findSnapshotProblem } from './snapshot-guard.mjs'

// 위성 본체가 아닌 것(로켓 잔해 R/B, 파편 DEB, 킥 모터 AKM·PKM 등)을 이름으로 거르는 정규식
const NOT_PAYLOAD = /\b(AKM|DEB|R\/B|ABM|PLATFORM|PKM)\b/
// 궤도 요소가 이 날수보다 오래되면 뺍니다(오래된 요소로 계산한 위치는 크게 틀림).
const MAX_EPOCH_AGE_DAYS = 45

// 받을 위성 묶음 목록입니다.
// name: 이름으로 찾기 / group: CelesTrak이 미리 묶어 둔 그룹으로 찾기
// category: 분류, mission: 공개 자료 기준 임무, dualUse: 군·민 겸용
// pick: 이름 조건(정규식), limit: 최신 순으로 남길 수
const FAMILIES = [
  { name: 'AEHF', category: 'military', mission: 'milsatcom' },
  { name: 'WGS', category: 'military', mission: 'milsatcom', pick: /^WGS F/ },
  { name: 'MUOS', category: 'military', mission: 'milsatcom', pick: /^MUOS-/ },
  { name: 'MILSTAR', category: 'military', mission: 'milsatcom', limit: 3 },
  { name: 'SKYNET', category: 'military', mission: 'milsatcom', pick: /^SKYNET 5/ },
  { name: 'SYRACUSE', category: 'military', mission: 'milsatcom' },
  { name: 'SBIRS', category: 'military', mission: 'missile-warning', pick: /^SBIRS/ },
  { name: 'DMSP', category: 'military', mission: 'weather', pick: /DMSP 5D-3/, limit: 4 },
  { name: 'SAR-LUPE', category: 'military', mission: 'isr' },
  { name: 'YAOGAN', category: 'military', mission: 'isr', limit: 12 },
  { name: 'SAPPHIRE', category: 'military', mission: 'ssa', pick: /^SAPPHIRE/ },
  { name: 'VICTUS', category: 'military', mission: 'ssa' },
  { name: 'PRAETORIAN', category: 'military', mission: 'unspecified', limit: 8 },
  { name: 'COSMO-SKYMED', category: 'military', mission: 'isr', dualUse: true, pick: /^COSMO-SKYMED \d$/ },
  { group: 'gps-ops', category: 'navigation', mission: 'pnt', dualUse: true, limit: 10 },
  { group: 'glo-ops', category: 'navigation', mission: 'pnt', dualUse: true, limit: 6 },
  { group: 'beidou', category: 'navigation', mission: 'pnt', dualUse: true, limit: 6 },
  { group: 'galileo', category: 'navigation', mission: 'pnt', limit: 6 },
  { name: 'ARIRANG', category: 'earth-observation', mission: 'imaging', pick: /KOMPSAT-[35]/ },
  { name: 'KOMPSAT-3A', category: 'earth-observation', mission: 'imaging' },
  { name: 'LANDSAT', category: 'earth-observation', mission: 'imaging', pick: /LANDSAT [89]/ },
  { name: 'SENTINEL', category: 'earth-observation', mission: 'imaging', pick: /^SENTINEL-\d[A-D]$/, limit: 6 },
  { name: 'TERRA', category: 'earth-observation', mission: 'imaging', pick: /^TERRA$/ },
  { name: 'AQUA', category: 'earth-observation', mission: 'imaging', pick: /^AQUA$/ },
  { name: 'GEO-KOMPSAT', category: 'weather', mission: 'weather' },
  { group: 'weather', category: 'weather', mission: 'weather', limit: 10 },
  { name: 'KOREASAT', category: 'communications', mission: 'satcom', limit: 3 },
  { name: 'INTELSAT', category: 'communications', mission: 'satcom', limit: 4 },
  { name: 'ONEWEB', category: 'communications', mission: 'satcom', limit: 4 },
  { name: 'STARLINK', category: 'communications', mission: 'satcom', limit: 8 },
  { group: 'science', category: 'science', mission: 'science', limit: 10 },
  { name: 'HST', category: 'science', mission: 'science', pick: /^HST$/ },
  { group: 'stations', category: 'crewed', mission: 'crewed', pick: /^(ISS \(ZARYA\)|CSS \(TIANHE\))$/ },
]

// 잠깐 기다리는 약속(요청 사이에 쉼)
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// 요청 실패는 "결과 없음"과 다릅니다. 실패가 하나라도 있으면 스냅샷을 쓰지 않습니다.
const failures = []

// 주소에서 글자를 받습니다. 실패하면 빈 글자를 돌려주고 실패 목록에 적습니다.
async function getText(url) {
  try {
    const response = await fetch(url)
    // [예절] 요청마다 0.5초 쉬어 CelesTrak 서버에 부담을 주지 않습니다.
    await sleep(500)
    if (response.ok) return response.text()
    failures.push(`${response.status} ${url}`)
  } catch (error) {
    failures.push(`${error.message} ${url}`)
  }
  return ''
}

// TLE 글자를 위성 목록으로 바꿉니다. TLE는 위성 하나가 세 줄(이름, 1로 시작하는 줄, 2로 시작하는 줄)입니다.
function parseTle(text) {
  // 줄로 나누고, 줄 끝 공백과 빈 줄을 없앱니다.
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter(Boolean)
  const rows = []
  // 세 줄씩 읽습니다. 둘째·셋째 줄이 '1 ', '2 '로 시작해야 올바른 묶음입니다.
  // 위성 번호(NORAD ID)는 첫째 줄의 3~7번째 글자입니다.
  for (let i = 0; i + 2 < lines.length; i += 3) {
    if (lines[i + 1].startsWith('1 ') && lines[i + 2].startsWith('2 ')) {
      rows.push({ name: lines[i].trim(), line1: lines[i + 1], line2: lines[i + 2], noradId: Number(lines[i + 1].slice(2, 7)) })
    }
  }
  return rows
}

// 궤도 요소가 며칠 전 것인지. 첫째 줄의 19~20번째 글자가 연도 두 자리, 21~32번째가 그해의 날짜(소수 포함)입니다.
function epochAgeDays(line1) {
  const yy = Number(line1.slice(18, 20))
  const day = Number(line1.slice(20, 32))
  // 두 자리 연도는 57 미만이면 2000년대, 아니면 1900년대(첫 인공위성이 1957년)
  const epoch = Date.UTC(yy < 57 ? 2000 + yy : 1900 + yy, 0, 1) + (day - 1) * 86_400_000
  return (Date.now() - epoch) / 86_400_000
}

// 위성 번호 → 위성. 같은 위성이 여러 묶음에 걸려도 한 번만 넣습니다.
const byId = new Map()

// 묶음마다 차례로 받습니다(동시에 보내지 않음).
for (const family of FAMILIES) {
  // 그룹 또는 이름으로 묻는 주소 조각. 이름은 주소에 넣을 수 있게 인코딩합니다.
  const query = family.group ? `GROUP=${family.group}` : `NAME=${encodeURIComponent(family.name)}`
  // 궤도 요소(TLE 형식)와 위성 목록(JSON)을 차례로 받습니다.
  const [tleText, catalogText] = [
    await getText(`https://celestrak.org/NORAD/elements/gp.php?${query}&FORMAT=tle`),
    await getText(`https://celestrak.org/satcat/records.php?${query}&FORMAT=json`),
  ]
  // 위성 목록 JSON을 읽습니다.
  let records = []
  try {
    records = JSON.parse(catalogText)
    // 결과가 없는 이름에는 CelesTrak이 JSON 대신 안내 문구로 답합니다. TLE가 있는데 목록만 없으면 실패로 칩니다.
  } catch {
    if (parseTle(tleText).length > 0) failures.push(`SATCAT 응답 오류: ${query}`)
  }
  // 위성 번호로 목록 정보를 찾을 수 있게 Map으로
  const recordById = new Map(records.map((record) => [record.NORAD_CAT_ID, record]))

  // 거르기: 본체만 → 이름 조건 → 너무 오래된 요소 제외 → 운용 종료('-')·소멸('D') 제외 → 최신(번호 큰) 순 → 개수 제한
  const rows = parseTle(tleText)
    .filter((row) => !NOT_PAYLOAD.test(row.name))
    .filter((row) => !family.pick || family.pick.test(row.name))
    .filter((row) => epochAgeDays(row.line1) <= MAX_EPOCH_AGE_DAYS)
    .filter((row) => !['-', 'D'].includes(recordById.get(row.noradId)?.OPS_STATUS_CODE))
    .sort((a, b) => b.noradId - a.noradId)
    .slice(0, family.limit ?? Infinity)

  // 이미 넣은 위성은 건너뛰고, 궤도 요소에 분류와 목록 정보를 합쳐 넣습니다.
  for (const row of rows) {
    if (byId.has(row.noradId)) continue
    const record = recordById.get(row.noradId)
    byId.set(row.noradId, {
      ...row,
      category: family.category,
      mission: family.mission,
      dualUse: family.dualUse ?? false,
      // 국제 식별 번호, 소유국, 발사일·발사장, 운용 상태, 원지점·근지점 고도, 주기, 궤도 경사, 레이더 반사 면적. 없으면 null
      objectId: record?.OBJECT_ID ?? null,
      owner: record?.OWNER ?? null,
      launchDate: record?.LAUNCH_DATE ?? null,
      launchSite: record?.LAUNCH_SITE ?? null,
      opsStatus: record?.OPS_STATUS_CODE ?? null,
      apogeeKm: record?.APOGEE ?? null,
      perigeeKm: record?.PERIGEE ?? null,
      periodMin: record?.PERIOD ?? null,
      inclinationDeg: record?.INCLINATION ?? null,
      rcsM2: record?.RCS ?? null,
    })
  }
  // 묶음마다 몇 기를 받았는지 찍습니다.
  console.log(`${query}: ${rows.length}기`)
}

// 위성 번호 순으로 정렬해, 다음에 받았을 때 바뀐 부분만 차이로 보이게 합니다.
const satellites = [...byId.values()].sort((a, b) => a.noradId - b.noradId)
// 저장해도 되는지 확인합니다(요청 실패, 너무 적은 수, 군사 위성 없음).
const problem = findSnapshotProblem(satellites, failures)
if (problem) {
  console.error(`기존 스냅샷을 유지합니다: ${problem}`)
  process.exit(1)
}

// 받은 시각·출처와 함께 저장합니다. 파일이 크므로 들여쓰지 않습니다.
await writeFile(
  new URL('../public/data/tle-snapshot.json', import.meta.url),
  `${JSON.stringify({ fetchedAt: new Date().toISOString(), source: 'CelesTrak', satellites })}\n`,
)
console.log(`저장: ${satellites.length}기`)
