// SatelliteFilterPanel 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 필터 패널의 세 모양(전체·간단히·카탈로그 타일)이 같은 필터를 바꾸는지 확인합니다.

import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import type { Satellite } from '@/entities/satellite'

import { useSatelliteFilter } from '../model/filter'
import SatelliteFilterPanel from './SatelliteFilterPanel.vue'

const base = {
  line1: '',
  line2: '',
  launchSite: null,
  launchDate: null,
  opsStatus: '+',
  periodMin: null,
  inclinationDeg: null,
  rcsM2: null,
  epoch: new Date(),
  objectId: null,
  apogeeKm: null,
  perigeeKm: null,
  dualUse: false,
}
const satellites: Satellite[] = [
  { ...base, noradId: 1, name: 'AEHF-1', category: 'military', mission: 'milsatcom', orbit: 'GEO', owner: 'US' },
  { ...base, noradId: 2, name: 'SKYNET 5A', category: 'military', mission: 'milsatcom', orbit: 'GEO', owner: 'UK' },
]

describe('SatelliteFilterPanel', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('분류 칩에 개수를 보여 주고 누르면 필터가 바뀐다', async () => {
    const wrapper = mount(SatelliteFilterPanel, { props: { satellites } })
    const store = useSatelliteFilter()
    const chip = wrapper.findAll('button').find((button) => button.text().startsWith('군사'))!
    expect(chip.text()).toContain('2')
    await chip.trigger('click')
    expect(store.filter.categories).toEqual(['military'])
    expect(chip.attributes('aria-pressed')).toBe('true')
  })

  it('필터가 있을 때만 초기화 버튼이 나타나고 누르면 비운다', async () => {
    const wrapper = mount(SatelliteFilterPanel, { props: { satellites } })
    const store = useSatelliteFilter()
    expect(wrapper.text()).not.toContain('필터 초기화')
    store.toggleOrbit('GEO')
    await wrapper.vm.$nextTick()
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '필터 초기화')!
      .trigger('click')
    expect(store.isActive).toBe(false)
  })

  it('dense에서는 임무와 운영 주체를 숨긴다', () => {
    const text = mount(SatelliteFilterPanel, { props: { satellites, dense: true } }).text()
    expect(text).not.toContain('운영 주체')
  })

  describe('카탈로그용 타일 모양', () => {
    it('임무는 선 도식 타일로, 분류·궤도는 탭 단추로 같은 필터를 바꾼다', async () => {
      const wrapper = mount(SatelliteFilterPanel, { props: { satellites, variant: 'tiles' } })
      const store = useSatelliteFilter()
      const tile = wrapper.findAll('.tiles__tile').find((button) => button.text().startsWith('군 위성통신'))!
      expect(tile.find('svg path').attributes('d')).toMatch(/^M/)
      expect(tile.text()).toContain('2')
      await tile.trigger('click')
      expect(store.filter.missions).toEqual(['milsatcom'])
      expect(tile.attributes('aria-pressed')).toBe('true')
      const tab = wrapper.findAll('.tiles__tab').find((button) => button.text().startsWith('GEO'))!
      await tab.trigger('click')
      expect(store.filter.orbits).toEqual(['GEO'])
    })

    it('검색 칸과 초기화 단추를 그대로 제공한다', async () => {
      const wrapper = mount(SatelliteFilterPanel, { props: { satellites, variant: 'tiles' } })
      expect(wrapper.text()).toContain('조건 선택')
      expect(wrapper.find('.tiles__reset').exists()).toBe(false)
      await wrapper
        .findAll('.tiles__tab')
        .find((button) => button.text().startsWith('군사'))!
        .trigger('click')
      await wrapper.get('.tiles__reset').trigger('click')
      expect(useSatelliteFilter().isActive).toBe(false)
    })
  })
})
