// PanelFrame 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 확인하는 것: 제목으로 구역 이름을 정한다

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import PanelFrame from './PanelFrame.vue'

describe('PanelFrame', () => {
  it('제목으로 구역 이름을 정한다', () => {
    const wrapper = mount(PanelFrame, { props: { title: '원격 측정' }, slots: { default: '<p>내용</p>' } })
    expect(wrapper.get('section').attributes('aria-labelledby')).toBe(wrapper.get('h2').attributes('id'))
    expect(wrapper.text()).toContain('내용')
  })
})
