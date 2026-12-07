// QuasarField 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 확인하는 것: WebGL이 없으면 정적 대체 화면을 보여 준다

import { flushPromises, mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import QuasarField from './QuasarField.vue'

describe('QuasarField', () => {
  beforeAll(() => {
    globalThis.IntersectionObserver ||= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as never
  })

  it('WebGL이 없으면 정적 대체 화면을 보여 준다', async () => {
    const wrapper = mount(QuasarField)
    await flushPromises()
    expect(wrapper.find('.field__fallback').exists()).toBe(true)
    expect(wrapper.attributes('aria-hidden')).toBe('true')
  })
})
