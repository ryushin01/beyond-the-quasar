// CSV 읽기(parseCsv) 테스트입니다. 내보낸 파일(toCsv)을 그대로 되읽을 수 있어야 합니다.
import { describe, expect, it } from 'vitest'

import { parseCsv, toCsv } from './csv'

describe('parseCsv', () => {
  it('toCsv가 만든 글자를 같은 표로 되읽는다(BOM, 쉼표·큰따옴표·줄바꿈이 든 칸)', () => {
    const rows = [
      ['시각', '메모'],
      ['2026-12-14 10:00:00Z', '맑음, 바람 "약함"\n둘째 줄'],
    ]
    expect(parseCsv(toCsv(rows))).toEqual(rows)
  })

  it('수식 주입을 막으려고 붙인 작은따옴표는 떼고, 숫자 칸은 글자로 돌려준다', () => {
    expect(parseCsv(toCsv([['=SUM(A1)', 4]]))).toEqual([['=SUM(A1)', '4']])
  })

  it('LF만 쓰는 파일과 끝의 빈 줄도 읽는다', () => {
    expect(parseCsv('a,b\n1,2\n\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
  })
})
