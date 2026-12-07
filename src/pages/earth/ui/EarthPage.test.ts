// EarthPage 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 「우주에서 지구를 보다」 화면의 문서 구조(목차, 제목 단계, 지금 장만 읽히는지)와 모션 단추를 확인합니다.

import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { useMotionPreference } from '@/shared/motion'

import EarthPage from './EarthPage.vue'

const render = () => mount(EarthPage, { attachTo: document.body, global: { stubs: { RouterLink: RouterLinkStub } } })

describe('EarthPage', () => {
  beforeAll(() => {
    globalThis.IntersectionObserver ||= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as never
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('여섯 장을 순서 있는 목차로 제공한다', async () => {
    const wrapper = render()
    await flushPromises()
    const nav = wrapper.get('nav')
    expect(nav.attributes('aria-label')).toBe('지구 관측 구역')
    expect(nav.findAll('li').map((item) => item.text())).toEqual(['궤도', '관측', '연결', '정밀', '목적', '유산'])
    expect(nav.get('[aria-current="location"]').text()).toBe('궤도')
    wrapper.unmount()
  })

  it('제목은 h1 하나이고 나머지 장은 h2로 이어진다', async () => {
    const wrapper = render()
    await flushPromises()
    expect(wrapper.findAll('h1')).toHaveLength(1)
    expect(wrapper.get('h1').text().replace(/\s+/g, '')).toBe('우주에서지구를내려다보다')
    expect(wrapper.findAll('h2')).toHaveLength(5)
    wrapper.unmount()
  })

  it('지금 장의 글만 보이고 나머지는 읽기 도구에서 숨긴다', async () => {
    const wrapper = render()
    await flushPromises()
    const copies = wrapper.findAll('.copy')
    expect(copies).toHaveLength(6)
    expect(copies[0]!.attributes('aria-hidden')).toBeUndefined()
    expect(copies.slice(1).every((copy) => copy.attributes('aria-hidden') === 'true')).toBe(true)
    wrapper.unmount()
  })

  it('장마다 앱 안의 화면으로 가는 단추를 둔다', async () => {
    const wrapper = render()
    await flushPromises()
    const targets = wrapper.findAllComponents(RouterLinkStub).map((link) => link.props('to'))
    expect(targets).toEqual(expect.arrayContaining(['/control', '/catalog', '/observatory']))
    expect(wrapper.text()).toContain('위성 관제 보기')
    wrapper.unmount()
  })

  it('아래 띠의 단추로 모션을 멈추고 다시 켠다', async () => {
    const wrapper = render()
    await flushPromises()
    const motion = useMotionPreference()
    const before = motion.userPaused.value
    const toggle = wrapper.get('.hud__cell--start')
    expect(toggle.attributes('aria-pressed')).toBeDefined()
    await toggle.trigger('click')
    expect(motion.userPaused.value).toBe(!before)
    await toggle.trigger('click')
    expect(motion.userPaused.value).toBe(before)
    wrapper.unmount()
  })
})
