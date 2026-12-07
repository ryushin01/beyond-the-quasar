// stats 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 카탈로그 첫 화면의 숫자 요약(위성·군사·운영 주체·궤도 종류)을 확인합니다.

import { describe, expect, it } from 'vitest'

import { AEHF_FIXTURE, ISS_FIXTURE } from '@/entities/satellite'

import { catalogStats } from './stats'

describe('catalogStats', () => {
  it('위성·군사 위성·운영 주체·궤도 종류를 센다', () => {
    const stats = catalogStats([AEHF_FIXTURE, ISS_FIXTURE, { ...ISS_FIXTURE, noradId: 1, owner: null }])
    expect(Object.fromEntries(stats.map((stat) => [stat.key, stat.value]))).toEqual({ satellites: 3, military: 1, owners: 2, orbits: 2 })
  })

  it('위성이 없으면 모두 0이다', () => {
    expect(catalogStats([]).every((stat) => stat.value === 0)).toBe(true)
  })
})
