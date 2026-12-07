// defineStore: 여러 컴포넌트가 함께 쓰는 전역 상태(스토어)를 만드는 Pinia 함수입니다.
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

// 고를 수 있는 배속: 실시간(1배), 1초에 1분(60배), 1초에 10분(600배)
export const WARP_RATES = [1, 60, 600] as const
// 위 목록에서 뽑은 타입: 1 | 60 | 600
export type WarpRate = (typeof WARP_RATES)[number]

// 관제 화면이 함께 보는 "임무 시계"입니다. 실제 시각에서 시작해 배속으로 앞당기거나 멈출 수 있습니다.
// 두 번째 인자가 함수인 "셋업 스토어" 방식: 컴포넌트의 <script setup>처럼 ref·computed·함수를 만들어 돌려줍니다.
export const useMissionClock = defineStore('mission-clock', () => {
  // 화면에 보여 줄 "임무 시각"
  const now = ref(new Date())
  // 지금 배속
  const rate = ref<WarpRate>(1)
  // 일시 정지 여부
  const paused = ref(false)
  // 임무 시각이 실제 시각보다 얼마나 앞서(또는 뒤처져) 있는지(밀리초)
  const offsetMs = ref(0)

  // 250ms마다 도는 타이머. 화면에 보일 필요가 없는 값이라 ref가 아닌 일반 변수입니다.
  let timer: ReturnType<typeof setInterval> | undefined
  // 이 시계를 쓰고 있는 화면 수. 0이 되면 타이머를 끕니다.
  let subscribers = 0
  // 마지막으로 tick한 실제 시각
  let last = Date.now()

  // 시계를 한 번 진행합니다.
  function tick(): void {
    const real = Date.now()
    // 지난번 tick 이후 흐른 실제 시간
    const delta = real - last
    last = real
    // 배속이 r이면 실제 시간 delta 동안 임무 시간은 delta × r 만큼 흘러야 합니다.
    // 실제 시각 자체가 이미 delta만큼 흘렀으므로, 차이(offset)에는 delta × (r − 1)만 더합니다.
    if (!paused.value) offsetMs.value += delta * (rate.value - 1)
    // 멈춘 동안에는 실제 시각이 흐른 만큼 차이를 빼서 임무 시각이 제자리에 있게 합니다.
    else offsetMs.value -= delta
    now.value = new Date(real + offsetMs.value)
  }

  // 화면이 시계를 쓰기 시작할 때 부릅니다.
  function start(): void {
    subscribers += 1
    // 이미 돌고 있으면 타이머를 또 만들지 않습니다.
    if (timer) return
    last = Date.now()
    timer = setInterval(tick, 250)
  }

  // 화면이 시계를 다 썼을 때 부릅니다.
  function stop(): void {
    subscribers = Math.max(0, subscribers - 1)
    // 쓰는 화면이 하나도 없으면 타이머를 끕니다(보이지 않는데 계속 돌지 않게).
    if (subscribers === 0 && timer) {
      clearInterval(timer)
      timer = undefined
    }
  }

  // 배속을 바꿉니다. 배속을 고르면 일시 정지도 풉니다.
  function setRate(next: WarpRate): void {
    rate.value = next
    paused.value = false
  }

  // 일시 정지 ↔ 재생
  function togglePaused(): void {
    paused.value = !paused.value
  }

  // 실제 시각(실시간)으로 되돌립니다.
  function reset(): void {
    offsetMs.value = 0
    rate.value = 1
    paused.value = false
    last = Date.now()
    now.value = new Date()
  }

  // "실시간"인지: 멈추지 않았고, 1배속이고, 실제 시각과의 차이가 2초 안일 때
  const isLive = computed(() => !paused.value && rate.value === 1 && Math.abs(offsetMs.value) < 2000)

  // 여기서 돌려준 것만 밖에서 쓸 수 있습니다.
  return { now, rate, paused, isLive, tick, start, stop, setRate, togglePaused, reset }
})
