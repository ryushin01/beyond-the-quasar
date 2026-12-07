// EarthStage 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// WebGL이 없는 환경에서 정적 대체 화면이 나오는지 확인합니다.

import { flushPromises, mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import EarthStage from './EarthStage.vue'

describe('EarthStage', () => {
  beforeAll(() => {
    globalThis.IntersectionObserver ||= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as never
  })

  it('WebGL이 없으면 정적 대체 화면을 보여 주고 그림은 읽기 도구에서 숨긴다', async () => {
    const wrapper = mount(EarthStage, { props: { active: 2 } })
    // 무대는 첫 화면이 그려진 뒤 한가할 때 켜집니다.
    await new Promise((resolve) => setTimeout(resolve, 120))
    await flushPromises()
    expect(wrapper.find('.stage__fallback').exists()).toBe(true)
    expect(wrapper.attributes('aria-hidden')).toBe('true')
    wrapper.unmount()
  })
})
