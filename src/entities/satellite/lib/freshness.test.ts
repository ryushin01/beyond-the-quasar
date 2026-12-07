// freshness 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 궤도 스냅샷이 오래됐는지 판단하는 기준(날수)을 확인합니다.

import { describe, expect, it } from 'vitest'

import { STALE_SNAPSHOT_DAYS, staleSnapshotDays } from './freshness'

const now = new Date('2026-11-16T00:00:00Z')
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000)

describe('staleSnapshotDays', () => {
  it('아직 받지 않았으면 null', () => {
    expect(staleSnapshotDays(null, now)).toBeNull()
  })
  it(`${STALE_SNAPSHOT_DAYS}일까지는 null`, () => {
    expect(staleSnapshotDays(daysAgo(STALE_SNAPSHOT_DAYS), now)).toBeNull()
  })
  it('날수를 내림하기 전 시간으로 비교한다(10일 12시간이면 경고)', () => {
    expect(staleSnapshotDays(daysAgo(STALE_SNAPSHOT_DAYS + 0.5), now)).toBe(STALE_SNAPSHOT_DAYS)
  })
  it('기준을 넘으면 지난 날수', () => {
    expect(staleSnapshotDays(daysAgo(STALE_SNAPSHOT_DAYS + 1), now)).toBe(STALE_SNAPSHOT_DAYS + 1)
    expect(staleSnapshotDays(daysAgo(40), now)).toBe(40)
  })
})
