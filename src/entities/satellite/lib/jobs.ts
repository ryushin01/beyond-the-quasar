// 오래 걸리는 궤도 계산을 "일감(job)"으로 묶은 파일입니다.
// 같은 함수를 두 곳에서 부릅니다: 웹 워커(orbit.worker.ts)와, 워커를 쓸 수 없을 때의 메인 스레드(model/useOrbitJob.ts).
// [경량화] 이 파일은 워커 조각에 통째로 들어가므로 천문 라이브러리(astronomy-engine)를 가져오지 않습니다.
//          맨눈 관측 여부처럼 해의 위치가 필요한 가벼운 계산은 결과를 받은 쪽(메인 스레드)에서 합니다.
// 일감과 결과는 워커와 주고받아야 하므로 "복사할 수 있는 값"(숫자·문자열·Date·배열·평범한 객체)만 담습니다.
// (Vue의 반응형 객체나 함수는 postMessage로 보낼 수 없습니다.)
import type { Pass, SkyTrackPoint } from '../model/types'
import { predictPasses, separationKm, skyTrack, toSatrec } from './orbit'
import { buildPassSchedule, type PassScheduleRow } from './schedule'

// 계산에 필요한 위성 정보만 추린 모양(번호와 궤도 요소 두 줄)
export interface Tle {
  noradId: number
  line1: string
  line2: string
}

// 관측지의 위치
interface Site {
  latitude: number
  longitude: number
  elevationM: number
}

// 일감의 종류. kind로 구분합니다.
export type OrbitJob =
  // 위성 하나의 24시간 통과 예측
  | { kind: 'passes'; tle: Tle; site: Site; fromMs: number }
  // 여러 위성의 통과 일정표
  | { kind: 'schedule'; tles: Tle[]; site: Site; fromMs: number; hours: number }
  // 어떤 위성에 가장 가까운 위성들
  | { kind: 'nearest'; tle: Tle; others: Tle[]; atMs: number; limit: number }
  // 여러 위성이 관측지 하늘을 지나가는 길(하늘 지도의 통과 궤적)
  | { kind: 'skyTracks'; tles: Tle[]; site: Site; atMs: number }

// 관측지에서 계산에 필요한 값만 뽑습니다(toTle과 같은 까닭).
export const toSite = ({ latitude, longitude, elevationM }: Site): Site => ({ latitude, longitude, elevationM })

// 위성에서 계산에 필요한 값만 뽑습니다. 새 객체를 만들므로 반응형 껍데기가 벗겨져 워커로 보낼 수 있습니다.
export const toTle = ({ noradId, line1, line2 }: Tle): Tle => ({ noradId, line1, line2 })

// 위성 하나의 통과 예측
export function passesJob(job: Extract<OrbitJob, { kind: 'passes' }>): Pass[] {
  return predictPasses(toSatrec(job.tle.line1, job.tle.line2), job.site, new Date(job.fromMs))
}

// 여러 위성의 통과 일정표(다음 통과가 빠른 순서)
export function scheduleJob(job: Extract<OrbitJob, { kind: 'schedule' }>): PassScheduleRow<Tle>[] {
  return buildPassSchedule(job.tles, job.site, new Date(job.fromMs), job.hours)
}

// 기준 위성에 가까운 순서로 limit기. 거리를 계산하지 못한 위성은 뺍니다.
export function nearestJob(job: Extract<OrbitJob, { kind: 'nearest' }>): { noradId: number; km: number }[] {
  const satrec = toSatrec(job.tle.line1, job.tle.line2)
  const date = new Date(job.atMs)
  return (
    job.others
      .map((item) => ({ noradId: item.noradId, km: separationKm(satrec, toSatrec(item.line1, item.line2), date) }))
      // 타입 가드로 km가 숫자임을 알려 줍니다. 궤도 요소가 깨져 NaN이 나온 위성도 뺍니다.
      .filter((row): row is { noradId: number; km: number } => row.km !== null && Number.isFinite(row.km))
      .sort((a, b) => a.km - b.km)
      .slice(0, job.limit)
  )
}

// 위성 하나가 하늘을 지나가는 길들
export interface SkyTrackRow {
  noradId: number
  runs: SkyTrackPoint[][]
}

// 위성마다 atMs 앞뒤로 하늘을 지나가는 길을 구합니다. 그 사이 지평선 위로 올라오지 않는 위성은 뺍니다.
export function skyTracksJob(job: Extract<OrbitJob, { kind: 'skyTracks' }>): SkyTrackRow[] {
  const date = new Date(job.atMs)
  return job.tles
    .map((tle) => ({ noradId: tle.noradId, runs: skyTrack(toSatrec(tle.line1, tle.line2), job.site, date) }))
    .filter((row) => row.runs.length > 0)
}

// 일감의 종류에 맞는 계산을 돌립니다(워커가 받은 일감을 이 함수에 넘김).
export function runOrbitJob(job: OrbitJob): Pass[] | PassScheduleRow<Tle>[] | { noradId: number; km: number }[] | SkyTrackRow[] {
  switch (job.kind) {
    case 'passes':
      return passesJob(job)
    case 'schedule':
      return scheduleJob(job)
    case 'nearest':
      return nearestJob(job)
    case 'skyTracks':
      return skyTracksJob(job)
  }
}
