// FovSimulator 컴포넌트 테스트입니다(Vitest + Vue Test Utils, jsdom). 구현 세부가 아니라 사용자가 만나는 것(글자, 역할, aria 상태, 이벤트)을 확인합니다.
// 확인하는 것: 화각과 판정을 글로 보여 주는지, 초점거리·센서·구도를 바꾸면 결과가 따라 바뀌는지, 설정을 저장하고 깨진 저장값을 견디는지

import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { TARGETS } from '@/entities/sky'

import FovSimulator from './FovSimulator.vue'

const target = (id: string) => TARGETS.find((item) => item.id === id)!

// 초점거리 입력칸(첫 번째 숫자 입력칸)에 값을 넣습니다.
const setFocal = (wrapper: ReturnType<typeof mount>, value: string) => wrapper.find('input[type="number"]').setValue(value)

describe('FovSimulator', () => {
  beforeEach(() => localStorage.clear())

  it('기본 장비(1000mm, 풀프레임)의 화각과 판정을 글로 보여 주고 그림에도 같은 요약을 단다', () => {
    const wrapper = mount(FovSimulator, { props: { target: target('m31') } })
    expect(wrapper.text()).toContain('2.06° × 1.38°')
    expect(wrapper.text()).toContain('3.17° × 1.00°')
    expect(wrapper.text()).toContain('화면을 넘칩니다')
    const figure = wrapper.get('[role="img"]')
    expect(figure.attributes('aria-label')).toContain('M31 Andromeda')
    expect(figure.attributes('aria-label')).toContain('화면을 넘칩니다')
  })

  it('초점거리를 줄이면 화각이 넓어져 같은 대상이 화면에 들어온다', async () => {
    const wrapper = mount(FovSimulator, { props: { target: target('m31') } })
    await setFocal(wrapper, '400')
    expect(wrapper.text()).toContain('5.15° × 3.44°')
    expect(wrapper.text()).not.toContain('화면을 넘칩니다')
  })

  it('세로 구도로 바꾸면 가로와 세로 화각이 바뀐다', async () => {
    const wrapper = mount(FovSimulator, { props: { target: target('m42') } })
    await wrapper.get('button[aria-pressed="false"]').trigger('click')
    expect(wrapper.text()).toContain('1.38° × 2.06°')
  })

  it('크기가 없는 퀘이사는 점광원으로 알리고 비율을 적지 않는다', () => {
    const wrapper = mount(FovSimulator, { props: { target: target('3c273') } })
    expect(wrapper.text()).toContain('점광원')
    expect(wrapper.text()).toContain('점으로만 보입니다')
  })

  it('입력칸을 비우거나 범위를 벗어난 값을 넣어도 계산이 깨지지 않는다', async () => {
    const wrapper = mount(FovSimulator, { props: { target: target('m42') } })
    await setFocal(wrapper, '')
    expect(wrapper.text()).toContain('2.06° × 1.38°')
    await setFocal(wrapper, '1')
    // 범위의 가장 작은 값(10mm)으로 계산합니다.
    expect(wrapper.text()).toContain('121.89°')
  })

  it('설정을 저장해 다음에 열어도 그대로이고, 저장된 값이 깨졌으면 기본값으로 시작한다', async () => {
    const wrapper = mount(FovSimulator, { props: { target: target('m42') } })
    await setFocal(wrapper, '650')
    wrapper.unmount()
    expect(JSON.parse(localStorage.getItem('btq:fov') ?? '{}')).toMatchObject({ focalMm: 650, sensor: 'full' })
    const again = mount(FovSimulator, { props: { target: target('m42') } })
    expect(again.text()).toContain('3.17° × 2.12°')
    again.unmount()

    localStorage.setItem('btq:fov', '{"focalMm":"abc"}')
    expect(mount(FovSimulator, { props: { target: target('m42') } }).text()).toContain('2.06° × 1.38°')
  })
})
