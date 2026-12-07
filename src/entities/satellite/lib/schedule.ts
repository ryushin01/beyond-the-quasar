import type { Pass, Satellite } from '../model/types'
import { predictPasses, toSatrec } from './orbit'

// 일정표의 한 줄: 위성 하나와 그 위성의 통과들
// T: 위성의 모양. 계산에는 궤도 요소 두 줄만 필요해서, 웹 워커는 그 값만 추린 객체를 넘깁니다(lib/jobs.ts).
export interface PassScheduleRow<T = Satellite> {
  satellite: T
  // 예측 구간 안의 모든 통과
  passes: Pass[]
  // 지금 진행 중이거나 다음에 시작할 통과(없으면 null)
  next: Pass | null
  // next가 이미 시작됐는지
  inProgress: boolean
}

// 여러 위성의 통과를 한 일정표로 모읍니다. 다음 통과가 빠른 위성이 위로 오고, 통과가 없는 위성은 맨 뒤로 갑니다.
export function buildPassSchedule<T extends { line1: string; line2: string }>(
  satellites: T[],
  observer: { latitude: number; longitude: number; elevationM: number },
  from: Date,
  hours = 24,
): PassScheduleRow<T>[] {
  // 정렬 기준: 다음 통과의 시작 시각. 통과가 없으면 무한대(=맨 뒤)
  const nextStart = (row: PassScheduleRow<T>): number => row.next?.aos.getTime() ?? Number.POSITIVE_INFINITY
  return (
    satellites
      .map((satellite) => {
        // 위성 수가 많으므로 60초 간격으로 성기게 훑습니다(시작·끝 시각은 predictPasses가 초 단위로 다듬음).
        const passes = predictPasses(toSatrec(satellite.line1, satellite.line2), observer, from, { hours, stepSec: 60, limit: 20 })
        const next = passes[0] ?? null
        // 시작 시각이 기준 시각보다 앞이면 진행 중인 통과입니다.
        return { satellite, passes, next, inProgress: next !== null && next.aos.getTime() <= from.getTime() }
      })
      // 다음 통과가 빠른 순서
      .sort((a, b) => nextStart(a) - nextStart(b))
  )
}
