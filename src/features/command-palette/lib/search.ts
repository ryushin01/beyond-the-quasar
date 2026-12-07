import type { Satellite } from '@/entities/satellite'

// 팔레트에 나오는 항목 하나입니다. kind에 따라 가진 정보가 다릅니다("구별된 유니온" 타입).
// kind를 확인하면 TypeScript가 그 항목의 나머지 필드를 정확히 알아냅니다.
export type CommandItem =
  // 화면으로 이동
  | { kind: 'page'; id: string; label: string; to: string }
  // 관측지 바꾸기
  | { kind: 'site'; id: string; label: string; siteId: string }
  // 위성 추적하기
  | { kind: 'satellite'; id: string; label: string; satellite: Satellite }

// 검색 대상이 되는 재료들
export interface CommandSources {
  pages: { to: string; label: string }[]
  sites: { id: string; label: string }[]
  satellites: Satellite[]
  // 관심 위성의 NORAD 번호
  watched: readonly number[]
}

// 위성은 수백 개라 결과에는 8개까지만 보여 줍니다.
const SATELLITE_LIMIT = 8

// 위성 → 팔레트 항목
const toSatelliteItem = (satellite: Satellite): CommandItem => ({
  kind: 'satellite',
  id: `sat-${satellite.noradId}`,
  label: satellite.name,
  satellite,
})

// 검색어에 맞는 위성을 찾아 순위를 매깁니다.
// 0점: 이름이 검색어로 "시작"하거나 번호가 정확히 같음 → 먼저
// 1점: 이름·번호·국제 식별 번호에 검색어가 "포함"됨 → 그다음
function rankSatellites(satellites: Satellite[], query: string): Satellite[] {
  const scored: { satellite: Satellite; score: number }[] = []
  for (const satellite of satellites) {
    const name = satellite.name.toLowerCase()
    const id = String(satellite.noradId)
    // -1은 "맞지 않음"
    let score = -1
    if (name.startsWith(query) || id === query) score = 0
    else if (name.includes(query) || id.includes(query) || (satellite.objectId ?? '').toLowerCase().includes(query)) score = 1
    if (score >= 0) scored.push({ satellite, score })
  }
  // 점수가 낮은(더 잘 맞는) 순서로. sort는 같은 점수끼리 원래 순서를 지킵니다(안정 정렬).
  return scored.sort((a, b) => a.score - b.score).map((item) => item.satellite)
}

// 팔레트에 보여 줄 항목을 정합니다.
// 검색어가 없으면 화면 목록과 관심 위성을, 있으면 일치하는 위성 → 화면 → 지상국 순서로 돌려줍니다.
export function searchCommands(rawQuery: string, sources: CommandSources): CommandItem[] {
  // 앞뒤 공백을 떼고 소문자로 맞춥니다.
  const query = rawQuery.trim().toLowerCase()
  const pages: CommandItem[] = sources.pages.map((page) => ({ kind: 'page', id: `page-${page.to}`, label: page.label, to: page.to }))
  if (!query) {
    const watched = sources.satellites.filter((satellite) => sources.watched.includes(satellite.noradId))
    return [...pages, ...watched.slice(0, SATELLITE_LIMIT).map(toSatelliteItem)]
  }
  const sites: CommandItem[] = sources.sites.map((site) => ({ kind: 'site', id: `site-${site.id}`, label: site.label, siteId: site.id }))
  return [
    ...rankSatellites(sources.satellites, query).slice(0, SATELLITE_LIMIT).map(toSatelliteItem),
    ...pages.filter((item) => item.label.toLowerCase().includes(query)),
    ...sites.filter((item) => item.label.toLowerCase().includes(query)),
  ]
}
