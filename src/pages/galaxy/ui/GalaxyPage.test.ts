// GalaxyPage 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 확인하는 것: 스냅샷 요약과 행성계 목록, 목록에서 고르면 상세(커밋·가지·종류·최근 커밋·GitHub 링크)가 나오는지, 받는 중·실패 안내

import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'

import { COMMIT_FIXTURES } from '@/entities/commit'

import GalaxyPage from './GalaxyPage.vue'

// 스냅샷을 읽는 조립 함수만 가짜로 바꿉니다(나머지 계산 함수는 진짜를 씀). 값은 테스트마다 바꿀 수 있게 ref로 둡니다.
const state = { pending: ref(false), failed: ref(false), refetch: vi.fn() }
vi.mock('@/entities/commit', async (original) => ({
  ...(await original<typeof import('@/entities/commit')>()),
  useCommitGalaxy: () => ({
    systems: computed(() => (state.pending.value || state.failed.value ? [] : COMMIT_FIXTURES)),
    owner: computed(() => 'sample'),
    fetchedAt: computed(() => new Date('2026-12-07T00:00:00Z')),
    isPending: state.pending,
    isError: state.failed,
    refetch: state.refetch,
  }),
}))

describe('GalaxyPage', () => {
  beforeEach(() => {
    state.pending.value = false
    state.failed.value = false
    state.refetch.mockClear()
  })

  it('제목은 h1 하나이고, 스냅샷 기준일과 합계를 알린다', () => {
    const wrapper = mount(GalaxyPage)
    expect(wrapper.findAll('h1')).toHaveLength(1)
    expect(wrapper.get('h1').text()).toBe('커밋 은하수')
    expect(wrapper.text()).toContain('2026-12-07 스냅샷 · 저장소 2개 · 커밋 11개 · 가지 2개')
  })

  it('행성계를 목록의 단추로 제공하고, 고르기 전에는 안내를 보여 준다', () => {
    const wrapper = mount(GalaxyPage)
    const items = wrapper.findAll('.galaxy-page__item')
    expect(items.map((item) => item.text())).toEqual(['orbit-console커밋 8 · 가지 2', 'sky-notes커밋 3 · 가지 0'])
    expect(items.every((item) => item.attributes('aria-pressed') === 'false')).toBe(true)
    expect(wrapper.text()).toContain('행성계를 고르면')
  })

  it('목록에서 고르면 그 저장소의 커밋·가지·종류별 수·최근 커밋과 GitHub 링크를 보여 준다', async () => {
    const wrapper = mount(GalaxyPage)
    await wrapper.findAll('.galaxy-page__item')[0]!.trigger('click')
    const detail = wrapper.get('.galaxy-page__detail')
    expect(detail.text()).toContain('orbit-console')
    expect(detail.text()).toContain('Sample repository with merged branches')
    expect(detail.text()).toContain('2026-11-01 ~ 2026-11-05')
    // 종류별: 기능 2, 수정 2, 병합 2, 그 밖 2
    expect(detail.findAll('dd').map((value) => value.text())).toEqual(['8', '2', '2026-11-01 ~ 2026-11-05', '2', '2', '2', '2'])
    // 최근 커밋은 최신이 위
    expect(detail.findAll('ol li').at(0)!.text()).toContain('Merge pull request #2')
    const link = detail.get('a')
    expect(link.attributes('href')).toBe('https://github.com/sample/orbit-console')
    expect(link.attributes('rel')).toContain('noopener')
    expect(wrapper.findAll('.galaxy-page__item')[0]!.attributes('aria-pressed')).toBe('true')
  })

  it('잘린 기록은 최근 것만 받았다고 알리고, 같은 줄을 다시 누르면 선택을 푼다', async () => {
    const wrapper = mount(GalaxyPage)
    const item = wrapper.findAll('.galaxy-page__item')[1]!
    await item.trigger('click')
    expect(wrapper.get('.galaxy-page__detail').text()).toContain('최근 300개만')
    await item.trigger('click')
    expect(item.attributes('aria-pressed')).toBe('false')
    expect(wrapper.text()).toContain('행성계를 고르면')
  })

  it('받는 중에는 상태로 알리고, 읽지 못하면 경고와 다시 시도 단추를 보여 준다', async () => {
    state.pending.value = true
    const wrapper = mount(GalaxyPage)
    expect(wrapper.get('[role="status"]').text()).toContain('읽는 중')
    state.pending.value = false
    state.failed.value = true
    await wrapper.vm.$nextTick()
    const alert = wrapper.get('[role="alert"]')
    expect(alert.text()).toContain('읽지 못했습니다')
    await alert.get('button').trigger('click')
    expect(state.refetch).toHaveBeenCalledOnce()
  })
})
