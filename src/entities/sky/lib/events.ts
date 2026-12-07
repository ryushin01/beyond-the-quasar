// astronomy-engine에서 "다음 ○○는 언제인가"를 찾아 주는 함수들을 가져옵니다.
import { SearchGlobalSolarEclipse, SearchLunarEclipse, SearchMoonPhase, Seasons } from 'astronomy-engine'

import { DAY_MS } from '@/shared/lib'

// 천문 현상의 종류: 보름달·절기·월식·일식
export type SkyEventId = 'fullMoon' | 'season' | 'lunarEclipse' | 'solarEclipse'

// 천문 현상 하나
export interface SkyEvent {
  id: SkyEventId
  // 일어나는 시각
  date: Date
  // 세부 종류. i18n 키 `event.kinds.<kind>`로 번역합니다(예: total, partial, marchEquinox).
  kind: string
}

// 보름달은 해와 달의 황경 차이가 180°일 때입니다.
const FULL_MOON_LONGITUDE = 180
// 보름달을 찾을 기간(일). 음력 한 달(약 29.5일)보다 넉넉하게 잡습니다.
const LUNAR_MONTH_SEARCH_DAYS = 40

// date 이후 처음 오는 절기(춘분·하지·추분·동지)를 찾습니다.
function nextSeason(date: Date): { date: Date; kind: string } {
  const year = date.getUTCFullYear()
  // 올해와 내년의 절기 8개를 시간순으로 늘어놓습니다(12월 말이면 다음 절기가 내년이므로).
  const candidates = [year, year + 1].flatMap((value) => {
    const seasons = Seasons(value)
    return [
      { date: seasons.mar_equinox.date, kind: 'marchEquinox' },
      { date: seasons.jun_solstice.date, kind: 'juneSolstice' },
      { date: seasons.sep_equinox.date, kind: 'septemberEquinox' },
      { date: seasons.dec_solstice.date, kind: 'decemberSolstice' },
    ]
  })
  // 기준 시각보다 뒤인 첫 절기. 내년 것까지 넣었으므로 반드시 하나는 있습니다(!).
  return candidates.find((season) => season.date > date)!
}

// date 이후 처음 오는 보름달·절기·월식·일식을 빠른 순서로 돌려줍니다.
export function upcomingSkyEvents(date: Date): SkyEvent[] {
  const fullMoon = SearchMoonPhase(FULL_MOON_LONGITUDE, date, LUNAR_MONTH_SEARCH_DAYS)
  const season = nextSeason(date)
  const lunar = SearchLunarEclipse(date)
  const solar = SearchGlobalSolarEclipse(date)
  const events: SkyEvent[] = [
    { id: 'season', date: season.date, kind: season.kind },
    { id: 'lunarEclipse', date: lunar.peak.date, kind: lunar.kind },
    { id: 'solarEclipse', date: solar.peak.date, kind: solar.kind },
  ]
  // 보름달 찾기는 기간 안에 없으면 null을 돌려줄 수 있어 있을 때만 넣습니다.
  if (fullMoon) events.push({ id: 'fullMoon', date: fullMoon.date, kind: 'fullMoon' })
  // 이른 순서로 정렬
  return events.sort((a, b) => a.date.getTime() - b.date.getTime())
}

// 달력 날짜(UTC) 기준으로 남은 날수를 셉니다. 시각은 버리고 "며칠 뒤"만 봅니다.
export function daysUntil(target: Date, now: Date): number {
  // 그 날 0시(UTC)의 밀리초
  const dayOf = (value: Date): number => Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate())
  return Math.round((dayOf(target) - dayOf(now)) / DAY_MS)
}
