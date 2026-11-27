import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import SiteHeader from './SiteHeader.vue'

describe('SiteHeader', () => {
  const wrapper = mount(SiteHeader, { global: { stubs: { RouterLink: RouterLinkStub } } })

  it('주요 메뉴 다섯 개와 로고 링크가 있다', () => {
    expect(wrapper.get('nav').attributes('aria-label')).toBe('주요 메뉴')
    expect(wrapper.findAll('nav li')).toHaveLength(5)
    expect(wrapper.text()).toContain('위성 관제')
  })

  it('메뉴 번호는 04 우주에서 지구를 보다, 05 이벤트 순서다', () => {
    const items = wrapper.findAll('nav li').map((item) => item.text().replace(/\s+/g, ' '))
    expect(items[3]).toContain('04')
    expect(items[3]).toContain('우주에서 지구를 보다')
    expect(items[4]).toContain('05')
    expect(items[4]).toContain('이벤트')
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
