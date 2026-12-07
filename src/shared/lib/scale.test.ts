// scale 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 값 → 화면 좌표 변환(일차·로그 눈금)과 시간 눈금 고르기를 확인합니다.

import { describe, expect, it } from 'vitest'

import { linearScale, logScale, utcHourTicks } from './scale'

describe('linearScale', () => {
  it('정의역을 치역으로 일차 변환하고 거꾸로 된 치역도 받는다', () => {
    const y = linearScale([-30, 90], [232, 16])
    expect(y(-30)).toBe(232)
    expect(y(90)).toBe(16)
    expect(y(30)).toBe(124)
    expect(y(120)).toBe(-38)
  })

  it('clamp면 정의역 밖 값을 양 끝으로 붙인다', () => {
    const x = linearScale([0, 100], [0, 1], { clamp: true })
    expect(x(-5)).toBe(0)
    expect(x(150)).toBe(1)
  })

  it('정의역이 거꾸로여도 같은 값을 준다', () => {
    expect(linearScale([10, 0], [0, 100])(2.5)).toBe(75)
  })

  it('정의역 폭이 0이면 치역 가운데', () => {
    expect(linearScale([5, 5], [0, 10])(5)).toBe(5)
  })
})

describe('logScale', () => {
  it('로그 눈금으로 변환하고 clamp면 양 끝을 넘지 않는다', () => {
    const y = logScale([200, 200_000], [436, 16], { clamp: true })
    expect(y(200)).toBe(436)
    expect(y(200_000)).toBeCloseTo(16, 10)
    expect(y(6324.555320336759)).toBeCloseTo(226, 10)
    expect(y(50)).toBe(436)
    expect(y(1e9)).toBeCloseTo(16, 10)
  })
})

describe('utcHourTicks', () => {
  const at = (iso: string) => Date.parse(iso)
  const hours = (ticks: number[]) => ticks.map((tick) => new Date(tick).toISOString().slice(11, 13))

  it('24시간을 네 칸이면 6시간 간격의 UTC 정시(d3 utcTicks와 같음)', () => {
    expect(hours(utcHourTicks(at('2026-11-16T02:35:00Z'), at('2026-11-17T02:35:00Z'), 4))).toEqual(['06', '12', '18', '00'])
  })

  it('16시간을 여섯 칸이면 3시간 간격', () => {
    expect(hours(utcHourTicks(at('2026-11-16T09:15:00Z'), at('2026-11-17T01:15:00Z'), 6))).toEqual(['12', '15', '18', '21', '00'])
  })

  it('끝 시각이 정시면 끝 눈금도 넣는다', () => {
    expect(hours(utcHourTicks(at('2026-11-16T00:00:00Z'), at('2026-11-16T03:00:00Z'), 3))).toEqual(['00', '01', '02', '03'])
  })

  it('아주 넓으면 하루 간격', () => {
    expect(utcHourTicks(at('2026-11-01T00:00:00Z'), at('2026-11-30T00:00:00Z'), 4).length).toBe(30)
  })
})
