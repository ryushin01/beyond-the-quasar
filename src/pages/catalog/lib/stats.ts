import type { Satellite } from '@/entities/satellite'

export interface CatalogStat {
  key: 'satellites' | 'military' | 'owners' | 'orbits'
  /** i18n 키 */
  label: string
  value: number
}

/** 첫 화면 아래 큰 숫자: 위성 수, 군사 위성 수, 운영 주체 수, 궤도 종류 수(알 수 없는 운영 주체는 빼고 셈) */
export function catalogStats(satellites: Satellite[]): CatalogStat[] {
  const owners = new Set(satellites.map((satellite) => satellite.owner).filter((owner): owner is string => Boolean(owner)))
  const orbits = new Set(satellites.map((satellite) => satellite.orbit))
  return [
    { key: 'satellites', label: 'catalog.statSatellites', value: satellites.length },
    { key: 'military', label: 'catalog.statMilitary', value: satellites.filter((satellite) => satellite.category === 'military').length },
    { key: 'owners', label: 'catalog.statOwners', value: owners.size },
    { key: 'orbits', label: 'catalog.statOrbits', value: orbits.size },
  ]
}
