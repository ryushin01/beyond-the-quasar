// EventPage 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 이벤트 화면의 문서 구조(HTML)를 스냅샷으로 고정합니다. 리팩터링으로 구조나 글이 뜻하지 않게 바뀌면 잡습니다.

import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import EventPage from './EventPage.vue'

describe('EventPage 구조', () => {
  beforeAll(() => {
    globalThis.IntersectionObserver ||= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as never
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  // 장(章)을 컴포넌트로 나누거나 정리해도 같은 문서를 그리는지 지킵니다. 범위 지정 속성(data-v-*)은 비교에서 뺍니다.
  it('같은 날에는 같은 문서 구조와 글을 그린다', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-20T12:00:00Z'), toFake: ['Date'] })
    const wrapper = mount(EventPage, { global: { stubs: { RouterLink: RouterLinkStub } } })
    await flushPromises()
    // 설명용 HTML 주석은 문서 구조가 아니므로 비교 전에 지웁니다(프로덕션 빌드에서는 어차피 빠짐). Vue가 넣는 자리 표시(v-if)는 남깁니다.
    const walker = document.createTreeWalker(wrapper.element, NodeFilter.SHOW_COMMENT)
    const notes: Node[] = []
    while (walker.nextNode()) if (walker.currentNode.nodeValue !== 'v-if') notes.push(walker.currentNode)
    for (const note of notes) note.parentNode?.removeChild(note)
    expect(wrapper.html().replace(/ data-v-[0-9a-f]{8}=""/g, '')).toMatchSnapshot()
    wrapper.unmount()
  })
})
