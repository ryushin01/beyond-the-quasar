// SkyDome 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 확인하는 것: 하늘 지도를 글로 요약한다 / 지평선 위 대상만 그리고 누르면 선택 이벤트를 보낸다 / 지나가는 저궤도 위성의 궤적을 그린다

import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { FIXTURES, ISS_FIXTURE, predictPasses, toSatrec } from '@/entities/satellite'

import SkyDome from './SkyDome.vue'

const date = new Date('2026-11-06T13:00:00Z')

describe('SkyDome', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('하늘 지도를 글로 요약한다', () => {
    const svg = mount(SkyDome, { props: { date, selectedId: 'm45', satellites: FIXTURES } }).get('svg')
    expect(svg.attributes('role')).toBe('img')
    expect(svg.attributes('aria-label')).toContain('대전')
  })

  it('지평선 위 대상만 그리고 누르면 선택 이벤트를 보낸다', async () => {
    const wrapper = mount(SkyDome, { props: { date, selectedId: 'm45', satellites: [] } })
    const targets = wrapper.findAll('.dome__target')
    expect(targets.length).toBeGreaterThan(0)
    expect(targets.length).toBeLessThan(12)
    await targets[0]!.trigger('click')
    expect(wrapper.emitted('select')).toHaveLength(1)
  })

  describe('위성 통과 궤적', () => {
    // 대전(기본 관측지) 하늘을 ISS가 지나가는 때의 한가운데
    const DAEJEON = { latitude: 36.35, longitude: 127.38, elevationM: 70 }
    const pass = predictPasses(toSatrec(ISS_FIXTURE.line1, ISS_FIXTURE.line2), DAEJEON, date, { minElevation: 0 })[0]!
    const middle = new Date((pass.aos.getTime() + pass.los.getTime()) / 2)

    it('지나가는 저궤도 위성의 지나온 길(실선)과 갈 길(점선)을 그린다', () => {
      const wrapper = mount(SkyDome, { props: { date: middle, selectedId: 'm45', satellites: FIXTURES } })
      const tracks = wrapper.findAll('.dome__track')
      expect(tracks).toHaveLength(1)
      const [past, future] = tracks[0]!.findAll('path')
      expect(past!.attributes('d')).toMatch(/^M-?[\d.]+ -?[\d.]+L/)
      expect(future!.classes()).toContain('dome__track-future')
      // 갈 길은 지나온 길이 끝난 자리(지금 위치)에서 시작합니다.
      const end = past!.attributes('d')!.split('L').at(-1)
      expect(future!.attributes('d')!.startsWith(`M${end}`)).toBe(true)
    })

    it('통과가 끝나면 궤적을 지우고, 위성을 숨기면 그리지 않는다', async () => {
      const wrapper = mount(SkyDome, { props: { date: middle, selectedId: 'm45', satellites: FIXTURES } })
      await wrapper.setProps({ date: new Date(pass.los.getTime() + 5 * 60_000) })
      expect(wrapper.findAll('.dome__track')).toHaveLength(0)
      await wrapper.setProps({ date: middle, satellites: [] })
      expect(wrapper.findAll('.dome__track')).toHaveLength(0)
    })

    it('정지궤도 위성은 궤적을 그리지 않는다', () => {
      const geo = FIXTURES.filter((satellite) => satellite.orbit === 'GEO')
      expect(mount(SkyDome, { props: { date: middle, selectedId: 'm45', satellites: geo } }).findAll('.dome__track')).toHaveLength(0)
    })
  })
})
