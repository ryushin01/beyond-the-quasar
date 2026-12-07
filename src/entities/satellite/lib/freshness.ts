import { DAY_MS } from '@/shared/lib'

// 스냅샷이 이 날수를 넘기면 화면에 알립니다. 궤도 요소(TLE)가 오래되면 낮은 궤도 위성의 위치 오차가 수십 km까지 커질 수 있습니다.
export const STALE_SNAPSHOT_DAYS = 10

// 스냅샷을 받은 지 며칠 지났는지(내림한 날수)를 돌려줍니다. 기준을 넘지 않았으면 null입니다.
export function staleSnapshotDays(fetchedAt: Date | null, now: Date): number | null {
  // 아직 스냅샷을 받지 못했으면 판단하지 않습니다.
  if (!fetchedAt) return null
  // 흐른 시간(밀리초)
  const elapsed = now.getTime() - fetchedAt.getTime()
  // 기준은 "내림하기 전"의 시간으로 비교합니다(10일 12시간이면 이미 넘은 것). 보여 줄 날수만 내림합니다.
  return elapsed > STALE_SNAPSHOT_DAYS * DAY_MS ? Math.floor(elapsed / DAY_MS) : null
}
