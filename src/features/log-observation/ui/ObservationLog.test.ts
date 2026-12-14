// ObservationLog 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 관측 일지 양식: 저장·삭제, 빈 기록 막기, CSV 내보내기를 확인합니다.

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { downloadText } from '@/shared/lib'

import { useObservationLog } from '../model/log'
import ObservationLog from './ObservationLog.vue'

vi.mock('@/shared/lib', async (original) => ({ ...(await original<typeof import('@/shared/lib')>()), downloadText: vi.fn() }))

describe('ObservationLog', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('기록을 저장하고 삭제한다', async () => {
    const wrapper = mount(ObservationLog, { props: { targetName: '3C 273' } })
    const log = useObservationLog()
    await wrapper.get('textarea').setValue('맑음')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(log.entries[0]?.note).toBe('맑음')
    expect(wrapper.text()).toContain('3/5')
    await wrapper.get('button[aria-label="3C 273 기록 삭제"]').trigger('click')
    expect(log.entries).toHaveLength(0)
  })

  it('기록이 비어 있으면 저장하지 않고 오류를 보여 준다', async () => {
    const wrapper = mount(ObservationLog, { props: { targetName: '3C 273' } })
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(useObservationLog().entries).toHaveLength(0)
    expect(wrapper.text()).toContain('기록을 입력해 주세요.')
  })

  it('기록을 CSV로 내보낸다(머리말, 관측지 이름, 쉼표가 든 메모)', async () => {
    const log = useObservationLog()
    log.add({ targetName: 'M42', siteId: 'daejeon', seeing: 4, note: '맑음, 바람 약함' })
    const wrapper = mount(ObservationLog, { props: { targetName: 'M42' } })
    await wrapper.get('button.log__export').trigger('click')
    const [filename, content, type] = vi.mocked(downloadText).mock.calls[0]!
    expect(filename).toMatch(/^observation-log-\d{4}-\d{2}-\d{2}\.csv$/)
    expect(type).toContain('text/csv')
    const lines = content.replace('\uFEFF', '').trim().split('\r\n')
    expect(lines[0]).toBe('기록 시각 (UTC),대상,관측지,시상 (1~5),메모')
    expect(lines[1]).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}Z,M42,대전,4,"맑음, 바람 약함"$/)
  })
  // 가져올 파일을 고른 것처럼 만듭니다. jsdom의 input.files는 읽기 전용이라 속성을 직접 정의합니다.
  async function pickFile(wrapper: ReturnType<typeof mount>, content: string): Promise<void> {
    const input = wrapper.get<HTMLInputElement>('input[type="file"]')
    Object.defineProperty(input.element, 'files', { value: [new File([content], 'log.csv', { type: 'text/csv' })], configurable: true })
    await input.trigger('change')
    await flushPromises()
  }

  it('내보낸 CSV를 다시 가져오면 같은 기록이 살아나고, 같은 파일을 또 가져와도 겹치지 않는다', async () => {
    const log = useObservationLog()
    log.add({ targetName: 'M42', siteId: 'daejeon', seeing: 4, note: '맑음, 바람 약함' })
    const wrapper = mount(ObservationLog, { props: { targetName: 'M42' } })
    await wrapper.get('button.log__export').trigger('click')
    const content = vi.mocked(downloadText).mock.calls.at(-1)![1]
    const original = log.entries[0]!

    // 브라우저 저장소를 지운 상황: 기록이 비어 있는 채로 파일을 가져옵니다.
    log.remove(original.id)
    expect(log.entries).toHaveLength(0)
    await pickFile(wrapper, content)

    expect(log.entries).toHaveLength(1)
    // 관측지 이름(대전)은 번호(daejeon)로, 시각은 초 단위까지 되돌아옵니다.
    expect(log.entries[0]).toMatchObject({ targetName: 'M42', siteId: 'daejeon', seeing: 4, note: '맑음, 바람 약함' })
    expect(log.entries[0]!.loggedAt.slice(0, 19)).toBe(original.loggedAt.slice(0, 19))
    expect(wrapper.get('.log__io [role="status"]').text()).toBe('기록 1건을 더했습니다.')

    await pickFile(wrapper, content)
    expect(log.entries).toHaveLength(1)
    expect(wrapper.get('.log__io [role="status"]').text()).toBe('새로 더할 기록이 없습니다.')
  })

  it('형식이 다른 파일은 가져오지 않고 그렇다고 알린다', async () => {
    const wrapper = mount(ObservationLog, { props: { targetName: 'M42' } })
    await pickFile(wrapper, '이름,나이\r\n홍길동,서른\r\n')
    expect(useObservationLog().entries).toHaveLength(0)
    expect(wrapper.get('.log__io [role="status"]').text()).toBe('관측 일지 CSV가 아니어서 읽지 못했습니다.')
  })
})
