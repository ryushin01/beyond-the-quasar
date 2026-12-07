// StaleSnapshotNotice 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 확인하는 것: 지난 날수를 상태 메시지로 알린다

import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'

import StaleSnapshotNotice from './StaleSnapshotNotice.vue'

it('지난 날수를 상태 메시지로 알린다', () => {
  const wrapper = mount(StaleSnapshotNotice, { props: { days: 14 } })
  expect(wrapper.attributes('role')).toBe('status')
  expect(wrapper.text()).toContain('14일')
})
