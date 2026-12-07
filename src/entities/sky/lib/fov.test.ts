// fov 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 화각 계산을 손으로 계산할 수 있는 값과 실제 장비 조합으로 확인하고, 대상이 화면에 차는 정도의 판정 경계를 확인합니다.

import { describe, expect, it } from 'vitest'

import { clampTo, fieldOfView, FOCAL_RANGE, formatAngle, framing } from './fov'

describe('fieldOfView', () => {
  it('풀프레임 + 초점거리 1000mm는 약 2.06° × 1.37°다', () => {
    const fov = fieldOfView(1000, 36, 24)!
    expect(fov.width).toBeCloseTo(2.062, 2)
    expect(fov.height).toBeCloseTo(1.375, 2)
    expect(fov.diagonal).toBeCloseTo(2.478, 2)
  })

  it('초점거리가 두 배면 화각은 거의 절반이다(각이 작을 때)', () => {
    const wide = fieldOfView(1000, 36, 24)!
    const narrow = fieldOfView(2000, 36, 24)!
    expect(wide.width / narrow.width).toBeCloseTo(2, 2)
  })

  it('센서 절반이 초점거리와 같으면 90°다', () => {
    expect(fieldOfView(18, 36, 36)!.width).toBeCloseTo(90, 6)
  })

  it('0 이하이거나 숫자가 아니면 계산하지 않는다', () => {
    expect(fieldOfView(0, 36, 24)).toBeNull()
    expect(fieldOfView(1000, -1, 24)).toBeNull()
    expect(fieldOfView(Number.NaN, 36, 24)).toBeNull()
  })
})

describe('framing', () => {
  const fov = fieldOfView(1000, 36, 24)!

  it('크기가 없는 대상은 점으로 본다', () => {
    expect(framing(undefined, fov)).toEqual({ fill: 0, verdict: 'point' })
  })

  it('안드로메다은하(190′ × 60′)는 1000mm 풀프레임을 넘친다', () => {
    const result = framing([190, 60], fov)
    expect(result.verdict).toBe('overflow')
    expect(result.fill).toBeCloseTo(190 / 60 / fov.width, 6)
  })

  it('가로·세로 가운데 더 꽉 차는 쪽을 쓴다', () => {
    // 가로는 절반이지만 세로가 화면을 넘는 경우
    expect(framing([60, 90], fov).verdict).toBe('overflow')
  })

  it('10%보다 작으면 작게, 80%를 넘으면 꽉 참으로 판정한다', () => {
    expect(framing([1.4, 1], fov).verdict).toBe('small')
    expect(framing([40, 20], fov).verdict).toBe('good')
    expect(framing([110, 60], fov).verdict).toBe('tight')
  })
})

describe('보조 함수', () => {
  it('1도 이상은 도, 그보다 작으면 각분으로 적는다', () => {
    expect(formatAngle(2.0624)).toBe('2.06°')
    expect(formatAngle(0.5)).toBe('30.0′')
  })

  it('범위를 벗어난 값은 끝으로 붙이고, 비었거나 숫자가 아니면 기본값을 쓴다', () => {
    expect(clampTo(5, FOCAL_RANGE, 1000)).toBe(10)
    expect(clampTo(99_999, FOCAL_RANGE, 1000)).toBe(20_000)
    expect(clampTo('650', FOCAL_RANGE, 1000)).toBe(650)
    expect(clampTo('abc', FOCAL_RANGE, 1000)).toBe(1000)
    expect(clampTo(null, FOCAL_RANGE, 1000)).toBe(1000)
    expect(clampTo('', FOCAL_RANGE, 1000)).toBe(1000)
  })
})
