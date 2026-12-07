// Preloader 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 확인하는 것: 이미 본 세션에서는 바로 끝낸다 / 처음이면 보조 기술에서 숨긴 막을 보여 준다

import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { introDone } from '@/shared/motion'

import Preloader from './Preloader.vue'

describe('Preloader', () => {
  beforeEach(() => {
    introDone.value = false
    sessionStorage.clear()
  })

  it('이미 본 세션에서는 바로 끝낸다', () => {
    sessionStorage.setItem('btq:intro-seen', '1')
    const wrapper = mount(Preloader)
    expect(wrapper.find('.loader').exists()).toBe(false)
    expect(introDone.value).toBe(true)
  })

  it('처음이면 보조 기술에서 숨긴 막을 보여 준다', async () => {
    const wrapper = mount(Preloader)
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.loader').attributes('aria-hidden')).toBe('true')
    expect(wrapper.findAll('.loader__cell')).toHaveLength(84)
  })
})
