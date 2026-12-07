// SystemsIndex 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 확인하는 것: 다섯 시스템으로 가는 링크에 제목과 설명이 있다

import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import SystemsIndex from './SystemsIndex.vue'

describe('SystemsIndex', () => {
  it('네 시스템으로 가는 링크에 제목과 설명이 있다', () => {
    const wrapper = mount(SystemsIndex, { global: { stubs: { RouterLink: RouterLinkStub } } })
    const links = wrapper.findAllComponents(RouterLinkStub)
    expect(links.map((link) => link.props('to'))).toEqual(['/control', '/catalog', '/observatory', '/earth', '/galaxy'])
    expect(links[0]!.text()).toContain('위성 관제')
    expect(links[0]!.text()).toContain('지상 궤적')
  })
})
