import type { Satellite } from '@/entities/satellite'

// 카탈로그 첫 화면 아래의 큰 숫자 하나
export interface CatalogStat {
  // 어떤 숫자인지(v-for의 key로도 씀)
  key: 'satellites' | 'military' | 'owners' | 'orbits'
  // 이름의 번역 키
  label: string
  value: number
}

// 큰 숫자 네 개를 계산합니다: 위성 수, 군사 위성 수, 운영 주체 수, 궤도 종류 수
export function catalogStats(satellites: Satellite[]): CatalogStat[] {
  // Set은 같은 값을 한 번만 담으므로 size가 "서로 다른 값의 개수"가 됩니다.
  // 운영 주체를 모르는(null) 위성은 빼고 셉니다. filter의 타입 가드가 결과를 string으로 좁혀 줍니다.
  const owners = new Set(satellites.map((satellite) => satellite.owner).filter((owner): owner is string => Boolean(owner)))
  const orbits = new Set(satellites.map((satellite) => satellite.orbit))
  return [
    { key: 'satellites', label: 'catalog.statSatellites', value: satellites.length },
    { key: 'military', label: 'catalog.statMilitary', value: satellites.filter((satellite) => satellite.category === 'military').length },
    { key: 'owners', label: 'catalog.statOwners', value: owners.size },
    { key: 'orbits', label: 'catalog.statOrbits', value: orbits.size },
  ]
}
