// UplinkForm 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 명령 양식: 시뮬레이션 안내와, 빠르게 여러 번 제출해도 한 번만 보내는지(중복 전송 방지)를 확인합니다.

import { VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useCommandLog } from '../model/commands'
import UplinkForm from './UplinkForm.vue'

function mountForm(rangeKm: number | null = 800) {
  return mount(UplinkForm, {
    props: { noradId: 25544, satelliteName: 'ISS', rangeKm },
    global: { plugins: [VueQueryPlugin] },
  })
}

describe('UplinkForm', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    setActivePinia(createPinia())
  })
  afterEach(() => vi.useRealTimers())

  it('시뮬레이션임을 안내한다', () => {
    expect(mountForm().text()).toContain('실제 위성으로 전송되지 않습니다')
  })

  it('같은 틱에 연달아 제출해도(빠른 더블 클릭·엔터) 한 번만 보낸다', async () => {
    const wrapper = mountForm()
    const log = useCommandLog()
    const form = wrapper.getComponent({ name: 'QForm' })
    // isPending은 다음 렌더에야 바뀌므로 그 사이의 두 번째 제출은 동기 잠금으로 막아야 합니다.
    form.vm.$emit('submit', new Event('submit'))
    form.vm.$emit('submit', new Event('submit'))
    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    expect(log.entries).toHaveLength(1)
  })

  it('보낸 뒤에는 잠금이 풀려 다시 보낼 수 있다', async () => {
    const wrapper = mountForm()
    const log = useCommandLog()
    const form = wrapper.getComponent({ name: 'QForm' })
    form.vm.$emit('submit', new Event('submit'))
    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    form.vm.$emit('submit', new Event('submit'))
    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    expect(log.entries).toHaveLength(2)
  })

  it('전송 중에는 다시 제출해도 한 번만 처리한다', async () => {
    const wrapper = mountForm()
    const log = useCommandLog()
    const form = wrapper.getComponent({ name: 'QForm' })
    form.vm.$emit('submit', new Event('submit'))
    await flushPromises()
    form.vm.$emit('submit', new Event('submit'))
    await flushPromises()
    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    expect(log.entries).toHaveLength(1)
    expect(log.entries[0]?.state).toBe('ack')
  })

  it('교신 범위 밖이면 대기로 기록한다', async () => {
    const wrapper = mountForm(null)
    const log = useCommandLog()
    wrapper.getComponent({ name: 'QForm' }).vm.$emit('submit', new Event('submit'))
    await vi.advanceTimersByTimeAsync(1000)
    await flushPromises()
    expect(log.entries[0]?.state).toBe('queued')
  })
})
