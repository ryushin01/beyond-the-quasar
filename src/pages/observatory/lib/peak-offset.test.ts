// peak-offset 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 절정 기준 시각 차이를 "절정 0:05 후"처럼 읽을 수 있는 글로 바꾸는 함수를 확인합니다.

import { describe, expect, it } from 'vitest'

import { describePeakOffset } from './peak-offset'

const translate = (key: string, values?: Record<string, unknown>): string =>
  `${key.split('.').pop()}${values ? ` ${String(values.span)}` : ''}`

describe('describePeakOffset', () => {
  it('절정과 전·후를 시:분으로 나눈다', () => {
    expect(describePeakOffset(0, translate)).toBe('atPeak')
    expect(describePeakOffset(-65, translate)).toBe('beforePeak 1:05')
    expect(describePeakOffset(5, translate)).toBe('afterPeak 0:05')
  })
})
