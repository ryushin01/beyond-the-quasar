// HomeManifesto 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 확인하는 것: 글자를 단어 단위로 나눠도 문장이 그대로 읽힌다

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import HomeManifesto from './HomeManifesto.vue'

describe('HomeManifesto', () => {
  it('글자를 단어 단위로 나눠도 문장이 그대로 읽힌다', () => {
    const wrapper = mount(HomeManifesto)
    expect(wrapper.get('p').text().replace(/\s+/g, ' ')).toContain('오늘 밤 3C 273에서 도착한 빛은')
    expect(wrapper.findAll('.manifesto__word').length).toBeGreaterThan(10)
  })
})
