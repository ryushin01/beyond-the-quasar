// space-weather 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// NOAA가 실패하면 스냅샷으로 넘어가는지, 요청 취소가 전달되는지 확인합니다.

import { afterEach, describe, expect, it, vi } from 'vitest'

import { fetchSpaceWeather } from './space-weather'

const scales = { '0': { DateStamp: '2026-11-16', TimeStamp: '02:19:00', R: { Scale: '0' }, S: { Scale: '0' }, G: { Scale: '2' } } }
const kp = [{ time_tag: '2026-11-15T21:00:00', Kp: 2 }]
const snapshot = { fetchedAt: '2026-11-14T03:17:00.000Z', source: 'NOAA SWPC', scales, kp }

describe('fetchSpaceWeather', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('NOAA가 실패하면 다시 시도하지 않고 바로 스냅샷으로 대신한다', async () => {
    const fetch = vi.fn(async (url: string) =>
      url.includes('noaa') ? new Response('', { status: 503 }) : new Response(JSON.stringify(snapshot)),
    )
    vi.stubGlobal('fetch', fetch)
    const result = await fetchSpaceWeather()
    expect(result.snapshotAt?.toISOString()).toBe(snapshot.fetchedAt)
    expect(fetch.mock.calls.filter(([url]) => url.includes('noaa'))).toHaveLength(2)
  })

  it('Vue Query가 요청을 취소하면 NOAA 요청도 멈춘다', async () => {
    const signals: AbortSignal[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            if (init?.signal) signals.push(init.signal)
            // 실제 fetch처럼 이미 멈춘 신호면 바로 실패합니다.
            if (init?.signal?.aborted) return reject(init.signal.reason)
            init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))
          }),
      ),
    )
    const controller = new AbortController()
    const pending = fetchSpaceWeather({ signal: controller.signal })
    await vi.waitFor(() => expect(signals.length).toBeGreaterThanOrEqual(2))
    controller.abort()
    await expect(pending).rejects.toBeDefined()
    // NOAA 두 요청과, 대신 받으려던 스냅샷 요청까지 모두 멈춘 신호를 받았습니다.
    expect(signals).toHaveLength(3)
    expect(signals.every((signal) => signal.aborted)).toBe(true)
  })
})
