// SiteHeader 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 확인하는 것: 주요 메뉴 여섯 개와 로고 링크가 있다 / 메뉴 번호는 04 우주에서 지구를 보다, 05 이벤트 순서다 / 시뮬레이션임을 항상 안내한다

import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import SiteHeader from './SiteHeader.vue'

describe('SiteHeader', () => {
  const wrapper = mount(SiteHeader, { global: { stubs: { RouterLink: RouterLinkStub } } })

  it('주요 메뉴 여섯 개와 로고 링크가 있다', () => {
    expect(wrapper.get('nav').attributes('aria-label')).toBe('주요 메뉴')
    expect(wrapper.findAll('nav li')).toHaveLength(6)
    expect(wrapper.text()).toContain('위성 관제')
  })

  it('메뉴 번호는 04 우주에서 지구를 보다, 05 이벤트 순서다', () => {
    const items = wrapper.findAll('nav li').map((item) => item.text().replace(/\s+/g, ' '))
    expect(items[3]).toContain('04')
    expect(items[3]).toContain('우주에서 지구를 보다')
    expect(items[4]).toContain('05')
    expect(items[4]).toContain('이벤트')
  })

  it('여섯 번째 메뉴는 06 커밋 은하수다', () => {
    const item = wrapper.findAll('nav li')[5]!.text().replace(/\s+/g, ' ')
    expect(item).toContain('06')
    expect(item).toContain('커밋 은하수')
  })

  it('시뮬레이션임을 항상 안내한다', () => {
    expect(wrapper.get('.banner').text()).toContain('실제 위성과 연결되지 않습니다')
  })

  it('메뉴 버튼이 대화상자를 연다고 알린다', () => {
    const burger = wrapper.get('.burger')
    expect(burger.attributes('aria-haspopup')).toBe('dialog')
    expect(burger.attributes('aria-expanded')).toBe('false')
  })
})
