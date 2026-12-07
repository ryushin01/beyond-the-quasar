// useOrbitJob 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 워커가 없으면 바로 계산하고, 있으면 워커에 맡기며, 옛 답은 버리고, 워커가 실패하면 메인 스레드에서 대신 계산하는지 확인합니다.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'

import type { OrbitJob } from '../lib/jobs'

// 가짜 워커: 받은 메시지를 모아 두고, 테스트가 원하는 때에 답이나 오류를 보냅니다.
class FakeWorker extends EventTarget {
  static last: FakeWorker | null = null
  posted: { id: number; job: OrbitJob }[] = []
  constructor() {
    super()
    FakeWorker.last = this
  }
  postMessage(message: { id: number; job: OrbitJob }): void {
    this.posted.push(message)
  }
  reply(id: number, result: unknown): void {
    this.dispatchEvent(new MessageEvent('message', { data: { id, result } }))
  }
  fail(): void {
    this.dispatchEvent(new Event('error'))
  }
}

// 일감 하나(내용은 중요하지 않고 fromMs로 구분)
const jobAt = (fromMs: number) =>
  ({
    kind: 'passes',
    tle: { noradId: 1, line1: 'a', line2: 'b' },
    site: { latitude: 0, longitude: 0, elevationM: 0 },
    fromMs,
  }) satisfies OrbitJob
// 메인 스레드에서 돌릴 계산(여기서는 fromMs를 그대로 돌려줌)
const run = vi.fn((job: { fromMs: number }) => `sync:${job.fromMs}`)

// 모듈 안의 "함께 쓰는 워커" 상태를 테스트마다 새로 시작하려고 매번 다시 불러옵니다.
async function load() {
  vi.resetModules()
  return (await import('./useOrbitJob')).useOrbitJob
}

beforeEach(() => {
  run.mockClear()
  FakeWorker.last = null
})
afterEach(() => vi.unstubAllGlobals())

describe('useOrbitJob', () => {
  it('Worker가 없으면 바로 계산한다', async () => {
    const useOrbitJob = await load()
    const scope = effectScope()
    const { result, ready } = scope.run(() => useOrbitJob(() => jobAt(1), run, ''))!
    expect(result.value).toBe('sync:1')
    expect(ready.value).toBe(true)
    scope.stop()
  })

  it('일감이 null이면 처음 값으로 둔다', async () => {
    const useOrbitJob = await load()
    const on = ref(true)
    const scope = effectScope()
    const { result, ready } = scope.run(() => useOrbitJob(() => (on.value ? jobAt(1) : null), run, 'none'))!
    on.value = false
    await nextTick()
    expect(result.value).toBe('none')
    expect(ready.value).toBe(false)
    scope.stop()
  })

  it('Worker가 있으면 워커에 맡기고 답이 오면 반영한다', async () => {
    vi.stubGlobal('Worker', FakeWorker)
    const useOrbitJob = await load()
    const scope = effectScope()
    const { result, ready } = scope.run(() => useOrbitJob(() => jobAt(1), run, ''))!
    const worker = FakeWorker.last!
    expect(worker.posted).toHaveLength(1)
    expect(ready.value).toBe(false)
    worker.reply(worker.posted[0]!.id, 'worker:1')
    expect(result.value).toBe('worker:1')
    expect(ready.value).toBe(true)
    expect(run).not.toHaveBeenCalled()
    scope.stop()
  })

  it('새 일감을 보낸 뒤에 온 옛 답은 버린다', async () => {
    vi.stubGlobal('Worker', FakeWorker)
    const useOrbitJob = await load()
    const from = ref(1)
    const scope = effectScope()
    const { result } = scope.run(() => useOrbitJob(() => jobAt(from.value), run, ''))!
    const worker = FakeWorker.last!
    from.value = 2
    await nextTick()
    expect(worker.posted).toHaveLength(2)
    worker.reply(worker.posted[0]!.id, 'worker:1')
    expect(result.value).toBe('')
    worker.reply(worker.posted[1]!.id, 'worker:2')
    expect(result.value).toBe('worker:2')
    scope.stop()
  })

  it('워커가 실패하면 기다리던 일감과 이후 일감을 메인 스레드에서 계산한다', async () => {
    vi.stubGlobal('Worker', FakeWorker)
    const useOrbitJob = await load()
    const from = ref(1)
    const scope = effectScope()
    const { result } = scope.run(() => useOrbitJob(() => jobAt(from.value), run, ''))!
    const worker = FakeWorker.last!
    worker.fail()
    expect(result.value).toBe('sync:1')
    from.value = 2
    await nextTick()
    expect(result.value).toBe('sync:2')
    expect(worker.posted).toHaveLength(1)
    scope.stop()
  })

  it('Worker를 만들지 못하면 바로 계산한다', async () => {
    vi.stubGlobal(
      'Worker',
      class {
        constructor() {
          throw new Error('blocked')
        }
      },
    )
    const useOrbitJob = await load()
    const scope = effectScope()
    const { result } = scope.run(() => useOrbitJob(() => jobAt(3), run, ''))!
    expect(result.value).toBe('sync:3')
    scope.stop()
  })
})
