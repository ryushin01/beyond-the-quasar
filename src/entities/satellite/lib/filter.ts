import type { Category, Mission, OrbitClass, Satellite } from '../model/types'

// 위성 목록을 거르는 조건 한 벌입니다.
export interface SatelliteFilter {
  // 검색어(이름·NORAD 번호·국제 식별 번호)
  query: string
  // 고른 분류들(비어 있으면 전부)
  categories: Category[]
  // 고른 임무들
  missions: Mission[]
  // 고른 궤도 종류들
  orbits: OrbitClass[]
  // 고른 운영 주체들
  owners: string[]
  // 군·민 겸용만 볼지
  dualUseOnly: boolean
  // 관심 위성만 볼지
  watchedOnly: boolean
}

// 아무 조건도 걸지 않은 상태. "초기화"할 때 이 값으로 되돌립니다.
export const EMPTY_FILTER: SatelliteFilter = {
  query: '',
  categories: [],
  missions: [],
  orbits: [],
  owners: [],
  dualUseOnly: false,
  watchedOnly: false,
}

// "아무것도 고르지 않았으면 통과, 골랐으면 그 안에 들어야 통과"라는 공통 규칙입니다.
const includesOrEmpty = <T>(selected: T[], value: T): boolean => selected.length === 0 || selected.includes(value)

// 조건에 맞는 위성만 남깁니다. watched는 관심 위성의 NORAD 번호 목록입니다.
export function filterSatellites(satellites: Satellite[], filter: SatelliteFilter, watched: readonly number[] = []): Satellite[] {
  // 검색어는 앞뒤 공백을 떼고 소문자로 맞춰 비교합니다(대소문자 구분 없이 찾기).
  const query = filter.query.trim().toLowerCase()
  // 모든 조건이 && 로 이어져 있어, 하나라도 어긋나면 빠집니다.
  return satellites.filter(
    (satellite) =>
      includesOrEmpty(filter.categories, satellite.category) &&
      includesOrEmpty(filter.missions, satellite.mission) &&
      includesOrEmpty(filter.orbits, satellite.orbit) &&
      // 운영 주체가 없는(null) 위성은 빈 글자로 비교합니다.
      includesOrEmpty(filter.owners, satellite.owner ?? '') &&
      (!filter.dualUseOnly || satellite.dualUse) &&
      (!filter.watchedOnly || watched.includes(satellite.noradId)) &&
      // 검색어가 없으면 통과, 있으면 이름·번호·식별 번호 중 하나에 들어 있어야 합니다.
      (query === '' ||
        satellite.name.toLowerCase().includes(query) ||
        String(satellite.noradId).includes(query) ||
        (satellite.objectId ?? '').toLowerCase().includes(query)),
  )
}

// 위성을 어떤 기준(pick)으로 묶어 묶음마다 개수를 셉니다. 필터 칩 옆의 숫자에 씁니다.
// pick이 null을 돌려준 위성은 세지 않습니다.
export function countBy<T extends string>(satellites: Satellite[], pick: (satellite: Satellite) => T | null): Map<T, number> {
  // Map: 키 → 값 표. 여기서는 "기준 값 → 개수"
  const counts = new Map<T, number>()
  for (const satellite of satellites) {
    const key = pick(satellite)
    // 처음 보는 키면 0에서 시작해 1을 더합니다.
    if (key !== null) counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}
