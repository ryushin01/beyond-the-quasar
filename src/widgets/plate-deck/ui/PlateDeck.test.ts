// PlateDeck 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 확인하는 것: 일곱 분류를 카탈로그 필터 링크로 보여 준다 / 분류별 위성 수를 보여 준다

import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { FIXTURES } from '@/entities/satellite'

import PlateDeck from './PlateDeck.vue'

describe('PlateDeck', () => {
  const wrapper = mount(PlateDeck, { props: { satellites: FIXTURES }, global: { stubs: { RouterLink: RouterLinkStub } } })

  it('일곱 분류를 카탈로그 필터 링크로 보여 준다', () => {
    const links = wrapper.findAllComponents(RouterLinkStub)
    expect(links).toHaveLength(7)
    expect(links[0]!.props('to')).toEqual({ path: '/catalog', query: { category: 'military' } })
  })

  it('분류별 위성 수를 보여 준다', () => {
    expect(wrapper.findAll('li')[0]!.text()).toContain('1기')
  })
})
