// CommitGalaxy 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 확인하는 것: 그림을 글로 요약하는지, WebGL이 없으면 목록으로 안내하고 조작 단추를 끄는지, 고른 행성계가 있을 때만 '전체 보기'가 나오는지
// (jsdom은 WebGL을 그리지 못하므로 실제로 그려지는지는 Cypress 컴포넌트 테스트가 봅니다.)

import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

import { COMMIT_FIXTURES } from '@/entities/commit'

import CommitGalaxy from './CommitGalaxy.vue'

describe('CommitGalaxy', () => {
  it('저장소·커밋·가지 수를 글로 요약해 그림의 이름으로도 쓴다', () => {
    const wrapper = mount(CommitGalaxy, { props: { systems: COMMIT_FIXTURES } })
    const summary = wrapper.get('figcaption').text()
    expect(summary).toContain('저장소 2개')
    expect(summary).toContain('커밋 11개')
    expect(summary).toContain('가지 2개')
    expect(wrapper.get('canvas').attributes('aria-label')).toBe(summary)
  })

  it('색만으로 구분하지 않도록 범례에 종류 이름을 글자로 적는다', () => {
    const wrapper = mount(CommitGalaxy, { props: { systems: COMMIT_FIXTURES } })
    for (const name of ['기능', '수정', '병합', '그 밖']) expect(wrapper.get('.galaxy__legend').text()).toContain(name)
  })

  it('WebGL을 쓸 수 없으면 목록으로 안내하고 조작 단추를 끈다', async () => {
    const wrapper = mount(CommitGalaxy, { props: { systems: COMMIT_FIXTURES } })
    // 장면 파일을 늦게 불러오므로 그 불러오기가 끝날 때까지 기다립니다.
    await vi.dynamicImportSettled()
    await flushPromises()
    expect(wrapper.text()).toContain('3D 화면을 그릴 수 없습니다')
    const buttons = wrapper.findAll('button')
    expect(buttons.map((button) => button.attributes('aria-label'))).toEqual(['왼쪽으로 돌리기', '오른쪽으로 돌리기', '가까이', '멀리'])
    for (const button of buttons) expect(button.attributes('disabled')).toBeDefined()
  })

  it("고른 행성계가 있을 때만 '전체 보기' 단추가 나오고, 누르면 선택을 푼다", async () => {
    const wrapper = mount(CommitGalaxy, { props: { systems: COMMIT_FIXTURES, selected: null } })
    expect(wrapper.text()).not.toContain('전체 보기')
    await wrapper.setProps({ selected: 1 })
    const reset = wrapper.findAll('button').find((button) => button.text() === '전체 보기')!
    await reset.trigger('click')
    expect(wrapper.emitted('update:selected')).toEqual([[null]])
  })
})
