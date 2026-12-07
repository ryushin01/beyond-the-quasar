// TargetCursor 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 확인하는 것: 장식이므로 보조 기술에서 숨긴다

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import TargetCursor from './TargetCursor.vue'

describe('TargetCursor', () => {
  it('장식이므로 보조 기술에서 숨긴다', () => {
    expect(mount(TargetCursor).get('.cursor').attributes('aria-hidden')).toBe('true')
  })
})
