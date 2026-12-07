// 오래 걸리는 궤도 계산(일감)을 웹 워커에 맡기고 결과를 ref로 돌려주는 컴포저블입니다.
// computed처럼 씁니다: 일감이 바뀌면 다시 계산하고, 결과가 오면 화면이 바뀝니다.
// 워커를 쓸 수 없으면(테스트 환경, 아주 오래된 브라우저, 워커 파일을 받지 못함) 같은 계산을 메인 스레드에서 바로 합니다.
import { useEventListener } from '@vueuse/core'
import { shallowRef, watch, type ShallowRef } from 'vue'

import type { OrbitJob } from '../lib/jobs'

// 화면 전체가 워커 하나를 함께 씁니다. undefined: 아직 만들지 않음, null: 쓸 수 없음
let shared: Worker | null | undefined
// 요청 번호. 답이 왔을 때 "가장 최근 요청의 답"인지 맞춰 봅니다.
let sequence = 0

function getWorker(): Worker | null {
  if (shared !== undefined) return shared
  // jsdom(단위 테스트)에는 Worker가 없습니다.
  if (typeof Worker === 'undefined') return (shared = null)
  try {
    // new URL(…, import.meta.url): Vite가 이 파일을 워커용 조각으로 따로 묶어 주소를 넣어 줍니다.
    shared = new Worker(new URL('../lib/orbit.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    shared = null
  }
  return shared
}

// job: 일감을 돌려주는 함수(계산할 것이 없으면 null). 안에서 읽은 반응형 값이 바뀌면 다시 계산합니다.
// run: 그 일감을 계산하는 함수(워커가 못 쓰일 때 메인 스레드에서 부름). 워커도 같은 함수를 부르므로 결과의 모양이 같습니다.
// initial: 첫 결과가 오기 전과 일감이 null일 때의 값
// 돌려주는 값: result(결과), ready(지금 일감의 결과를 한 번이라도 받았는지. "없음" 안내를 계산이 끝난 뒤에만 보이려고)
export function useOrbitJob<J extends OrbitJob, R>(
  job: () => J | null,
  run: (job: J) => R,
  initial: R,
): { result: ShallowRef<R>; ready: ShallowRef<boolean> } {
  const result = shallowRef(initial)
  const ready = shallowRef(false)
  // 이 컴포넌트가 마지막으로 보낸 요청(답을 기다리는 중이면 값이 있음)
  let pending: { id: number; job: J } | null = null

  const worker = getWorker()
  if (worker) {
    // 워커의 답. 그 사이 새 요청을 보냈다면 옛 답은 버립니다(번호가 다름).
    // 컴포넌트가 사라지면 useEventListener가 듣기를 그만둡니다.
    useEventListener(worker, 'message', (event: MessageEvent) => {
      if (event.data.id !== pending?.id) return
      pending = null
      result.value = event.data.result
      ready.value = true
    })
    // 워커가 실패하면(파일을 받지 못함, 계산 중 오류) 앞으로는 워커를 쓰지 않고, 기다리던 일감은 여기서 계산합니다.
    useEventListener(worker, 'error', () => {
      shared = null
      if (!pending) return
      result.value = run(pending.job)
      ready.value = true
      pending = null
    })
  }

  watch(
    job,
    (next) => {
      if (!next) {
        pending = null
        result.value = initial
        ready.value = false
        return
      }
      // shared를 다시 봅니다: 다른 컴포넌트에서 워커가 실패했으면 null로 바뀌어 있습니다.
      if (worker && shared) {
        pending = { id: ++sequence, job: next }
        worker.postMessage(pending)
      } else {
        result.value = run(next)
        ready.value = true
      }
    },
    // 처음 한 번은 바로 계산합니다.
    { immediate: true },
  )

  return { result, ready }
}
