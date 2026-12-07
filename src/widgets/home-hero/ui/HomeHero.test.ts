// HomeHero 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 확인하는 것: h1은 온전한 문장을 읽어 주고 글자 조각은 숨긴다 / 다음 구역으로 가는 링크가 있다

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import HomeHero from './HomeHero.vue'

describe('HomeHero', () => {
  beforeAll(() => {
    globalThis.IntersectionObserver ||= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as never
  })

  it('h1은 온전한 문장을 읽어 주고 글자 조각은 숨긴다', () => {
    const wrapper = mount(HomeHero)
    expect(wrapper.get('h1 .sr-only').text()).toBe('Beyond The Quasar')
    expect(wrapper.findAll('h1 .hero__line').every((line) => line.attributes('aria-hidden') === 'true')).toBe(true)
  })

  it('다음 구역으로 가는 링크가 있다', () => {
    expect(mount(HomeHero).get('a').attributes('href')).toBe('#stop-sky')
  })
})
