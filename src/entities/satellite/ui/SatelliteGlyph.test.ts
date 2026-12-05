import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import SatelliteGlyph from './SatelliteGlyph.vue'

describe('SatelliteGlyph', () => {
  it('임무 유형의 선 도식을 그리고 읽기 도구에서는 숨긴다', () => {
    const wrapper = mount(SatelliteGlyph, { props: { mission: 'milsatcom' } })
    expect(wrapper.get('svg').attributes('aria-hidden')).toBe('true')
    expect(wrapper.get('path').attributes('d')).toMatch(/^M/)
  })

  it('임무가 다르면 다른 형상을 그린다', () => {
    const dish = mount(SatelliteGlyph, { props: { mission: 'milsatcom' } })
      .get('path')
      .attributes('d')
    const station = mount(SatelliteGlyph, { props: { mission: 'crewed' } })
      .get('path')
      .attributes('d')
    expect(dish).not.toBe(station)
  })
})
