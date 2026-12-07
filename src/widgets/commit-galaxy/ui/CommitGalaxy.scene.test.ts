// CommitGalaxy 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 컴포넌트와 3D 장면의 연결을 봅니다. 장면 파일을 가짜로 바꿔, 컴포넌트가 장면에 무엇을 언제 시키는지 확인합니다:
// 자료 넘기기, 고른 행성계로 다가가기, 누른 곳의 행성계 고르기(끈 것은 제외), 자동 회전 조건, 화면을 떠날 때 정리

import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { COMMIT_FIXTURES } from '@/entities/commit'
import { useMotionPreference } from '@/shared/motion'

import CommitGalaxy from './CommitGalaxy.vue'

// 가짜 장면: 불린 기록만 남깁니다. vi.hoisted로 vi.mock보다 먼저 만들어 둡니다.
const fake = vi.hoisted(() => {
  const scene = {
    setBodies: vi.fn(),
    setColors: vi.fn(),
    focus: vi.fn(),
    pick: vi.fn((): number | null => null),
    rotate: vi.fn(),
    zoom: vi.fn(),
    setAutoRotate: vi.fn(),
    resize: vi.fn(),
    dispose: vi.fn(),
  }
  return { scene, create: vi.fn(() => scene) }
})
vi.mock('../lib/scene', () => ({ createGalaxyScene: fake.create }))

// 컴포넌트를 띄우고 장면 파일을 다 받을 때까지 기다립니다.
async function ready(props: { selected?: number | null } = {}) {
  const wrapper = mount(CommitGalaxy, { props: { systems: COMMIT_FIXTURES, ...props } })
  await vi.dynamicImportSettled()
  await flushPromises()
  return wrapper
}

describe('CommitGalaxy와 장면', () => {
  beforeEach(() => {
    for (const fn of Object.values(fake.scene)) fn.mockClear()
    fake.create.mockClear()
    fake.scene.pick.mockReturnValue(null)
    // 모션이 켜진 상태에서 시작합니다(앞 테스트가 꺼 두었으면 다시 켬).
    const motion = useMotionPreference()
    if (motion.userPaused.value) motion.toggle()
  })

  it('장면이 준비되면 저장소마다의 자리·색 묶음·선을 넘긴다', async () => {
    await ready()
    expect(fake.create).toHaveBeenCalledOnce()
    const bodies = fake.scene.setBodies.mock.calls.at(-1)![0]
    expect(bodies).toHaveLength(2)
    expect(bodies[0].positions).toHaveLength(8)
    expect(bodies[0].groups).toEqual(['other', 'feat', 'fix', 'other', 'merge', 'feat', 'fix', 'merge'])
    expect(bodies[0].merges.filter(Boolean)).toHaveLength(2)
    expect(bodies[0].arcs).toHaveLength(2)
    // 조작 단추가 켜집니다.
    expect(fake.scene.resize).toHaveBeenCalled()
  })

  it('돌리기·확대 단추가 장면을 움직인다', async () => {
    const wrapper = await ready()
    const press = (name: string) => wrapper.get(`button[aria-label="${name}"]`).trigger('click')
    await press('왼쪽으로 돌리기')
    await press('오른쪽으로 돌리기')
    await press('가까이')
    await press('멀리')
    expect(fake.scene.rotate.mock.calls.map(([angle]) => Math.sign(angle))).toEqual([-1, 1])
    expect(fake.scene.zoom.mock.calls.map(([factor]) => factor < 1)).toEqual([true, false])
  })

  it('고른 행성계로 다가가고, 들여다보는 동안에는 자동 회전을 멈춘다', async () => {
    const wrapper = await ready({ selected: null })
    expect(fake.scene.setAutoRotate).toHaveBeenLastCalledWith(true)
    await wrapper.setProps({ selected: 1 })
    expect(fake.scene.focus).toHaveBeenLastCalledWith(1, true)
    expect(fake.scene.setAutoRotate).toHaveBeenLastCalledWith(false)
    await wrapper.setProps({ selected: null })
    expect(fake.scene.focus).toHaveBeenLastCalledWith(null, true)
    expect(fake.scene.setAutoRotate).toHaveBeenLastCalledWith(true)
  })

  it('모션을 끄면 자동 회전을 멈추고, 다가갈 때도 움직임 없이 바로 옮긴다', async () => {
    const wrapper = await ready({ selected: null })
    useMotionPreference().toggle()
    await wrapper.vm.$nextTick()
    expect(fake.scene.setAutoRotate).toHaveBeenLastCalledWith(false)
    await wrapper.setProps({ selected: 0 })
    expect(fake.scene.focus).toHaveBeenLastCalledWith(0, false)
  })

  it('별 가까이를 누르면 그 행성계를 고르고, 끌었다 놓은 것이나 빈 곳은 고르지 않는다', async () => {
    const wrapper = await ready({ selected: null })
    const canvas = wrapper.get('canvas')
    // 누른 자리에서 거의 움직이지 않고 뗌 → 고름
    fake.scene.pick.mockReturnValue(1)
    await canvas.trigger('pointerdown', { clientX: 100, clientY: 100 })
    await canvas.trigger('pointerup', { clientX: 102, clientY: 101 })
    expect(fake.scene.pick).toHaveBeenLastCalledWith(102, 101)
    expect(wrapper.emitted('update:selected')).toEqual([[1]])
    // 끌어서 돌린 뒤 뗌 → 고르지 않음
    fake.scene.pick.mockClear()
    await canvas.trigger('pointerdown', { clientX: 100, clientY: 100 })
    await canvas.trigger('pointerup', { clientX: 180, clientY: 100 })
    expect(fake.scene.pick).not.toHaveBeenCalled()
    // 빈 곳을 누름 → 선택이 바뀌지 않음
    fake.scene.pick.mockReturnValue(null)
    await canvas.trigger('pointerdown', { clientX: 10, clientY: 10 })
    await canvas.trigger('pointerup', { clientX: 10, clientY: 10 })
    expect(wrapper.emitted('update:selected')).toHaveLength(1)
  })

  it('화면을 떠나면 장면을 정리하고, 받는 사이에 떠나면 장면을 만들지 않는다', async () => {
    const wrapper = await ready()
    wrapper.unmount()
    expect(fake.scene.dispose).toHaveBeenCalledOnce()

    fake.create.mockClear()
    const early = mount(CommitGalaxy, { props: { systems: COMMIT_FIXTURES } })
    early.unmount()
    await vi.dynamicImportSettled()
    await flushPromises()
    expect(fake.create).not.toHaveBeenCalled()
  })
})
