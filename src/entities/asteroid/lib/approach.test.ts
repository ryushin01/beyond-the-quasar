// approach 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 소행성 접근 자료의 단위 변환(AU → 달 거리), 지름 어림, 앞으로·지난 접근 고르기, 깨진 줄 버리기를 확인합니다.

import { describe, expect, it } from 'vitest'

import { estimateDiameterM, recentApproaches, toCloseApproach, toLunarDistances, upcomingApproaches, type CloseApproach } from './approach'

const at = (iso: string, designation: string): CloseApproach => ({
  designation,
  name: designation,
  date: new Date(iso),
  distanceAu: 0.01,
  velocityKmS: 5,
  absoluteMagnitude: 27,
})

describe('근지구 소행성 접근', () => {
  it('천문단위를 달 거리(LD) 배수로 바꾼다', () => {
    expect(toLunarDistances(0.00257)).toBeCloseTo(1, 1)
    expect(toLunarDistances(0.05)).toBeCloseTo(19.46, 1)
  })

  it('절대 등급으로 지름 범위를 어림한다(H 22 ≈ 100~300 m, H 27 ≈ 10~25 m)', () => {
    const big = estimateDiameterM(22)
    expect(big.min).toBeGreaterThan(90)
    expect(big.max).toBeLessThan(300)
    const small = estimateDiameterM(27)
    expect(small.min).toBeCloseTo(10.6, 0)
    expect(small.max).toBeCloseTo(23.7, 0)
  })

  it('지금 이후의 접근만 날짜순으로 고른다', () => {
    const list = [at('2026-11-20T00:00:00Z', 'C'), at('2026-11-10T00:00:00Z', 'past'), at('2026-11-17T00:00:00Z', 'A')]
    expect(upcomingApproaches(list, new Date('2026-11-16T00:00:00Z')).map((item) => item.designation)).toEqual(['A', 'C'])
    expect(upcomingApproaches(list, new Date('2026-11-16T00:00:00Z'), 1)).toHaveLength(1)
  })

  it('앞으로의 접근이 없을 때 쓸 가장 최근의 지난 접근을 날짜순으로 고른다', () => {
    const list = [
      at('2026-11-20T00:00:00Z', 'C'),
      at('2026-11-10T00:00:00Z', 'A'),
      at('2026-11-17T00:00:00Z', 'B'),
      at('2027-01-01T00:00:00Z', 'future'),
    ]
    const now = new Date('2026-12-01T00:00:00Z')
    expect(recentApproaches(list, now, 2).map((item) => item.designation)).toEqual(['B', 'C'])
    expect(recentApproaches(list, now).map((item) => item.designation)).toEqual(['A', 'B', 'C'])
    expect(recentApproaches([], now)).toEqual([])
  })

  it('스냅샷의 깨진 줄은 버린다', () => {
    expect(
      toCloseApproach({
        designation: '2026 VW15',
        name: '(2026 VW15)',
        date: '2026-11-16T05:25:55.000Z',
        distanceAu: 0.013,
        velocityKmS: 6.06,
        absoluteMagnitude: 27.07,
      }),
    ).not.toBeNull()
    expect(toCloseApproach({ designation: 'x', date: 'not a date', distanceAu: 0.01, velocityKmS: 5 })).toBeNull()
    expect(toCloseApproach({ designation: 'x', date: '2026-11-16T00:00:00Z', distanceAu: '0.01', velocityKmS: 5 })).toBeNull()
    expect(toCloseApproach(null)).toBeNull()
  })
})
