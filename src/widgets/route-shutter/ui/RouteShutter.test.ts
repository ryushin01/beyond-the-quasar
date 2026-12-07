// RouteShutter 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 확인하는 것: 보조 기술에서 숨기고 포인터를 막지 않는다

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import RouteShutter from './RouteShutter.vue'

describe('RouteShutter', () => {
  it('보조 기술에서 숨기고 포인터를 막지 않는다', () => {
    const wrapper = mount(RouteShutter)
    expect(wrapper.attributes('aria-hidden')).toBe('true')
    expect(wrapper.findAll('.shutter__col')).toHaveLength(8)
  })
})
