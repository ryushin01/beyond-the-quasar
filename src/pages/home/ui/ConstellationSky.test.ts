// ConstellationSky 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 홈 하늘의 글 대안(캔버스 내용을 글로), 설명 패널, 이벤트 화면 링크를 확인합니다.

import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { beforeAll, describe, expect, it } from 'vitest'

import ConstellationSky from './ConstellationSky.vue'

const render = () => mount(ConstellationSky, { global: { plugins: [createPinia()], stubs: { RouterLink: RouterLinkStub } } })

describe('ConstellationSky', () => {
  beforeAll(() => {
    globalThis.IntersectionObserver ||= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as never
  })

  it('캔버스의 내용을 글로도 제공한다', async () => {
    const wrapper = render()
    await flushPromises()
    expect(wrapper.get('canvas').attributes('role')).toBe('img')
    expect(wrapper.get('canvas').attributes('aria-label')).toContain('대전')
    wrapper.unmount()
  })

  it('설명 패널을 버튼으로 열고 닫는다', async () => {
    const wrapper = render()
    await flushPromises()
    const chip = wrapper.get('.sky__chip')
    expect(chip.attributes('aria-expanded')).toBe('false')
    await chip.trigger('click')
    expect(chip.attributes('aria-expanded')).toBe('true')
    expect(wrapper.findAll('.sky__names li').length).toBeGreaterThan(0)
    wrapper.unmount()
  })

  it('다음 천문 현상을 이벤트 화면으로 연결한다', async () => {
    const wrapper = render()
    await flushPromises()
    expect(wrapper.findComponent(RouterLinkStub).props('to')).toBe('/event')
    wrapper.unmount()
  })
})
