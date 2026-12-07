// http 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// JSON 요청 도우미: 실패 처리(스스로 다시 시도하지 않음), 요청 취소, 시간 제한을 확인합니다.

import { afterEach, describe, expect, it, vi } from 'vitest'

import { getJson, withTimeout } from './http'

describe('getJson', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('JSON 본문을 돌려준다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ ok: 1 }), { headers: { 'content-type': 'application/json' } })),
    )
    await expect(getJson('/data/a.json')).resolves.toEqual({ ok: 1 })
  })

  it('2xx가 아니면 실패하고 스스로 다시 시도하지 않는다(재시도는 Vue Query가 정함)', async () => {
    const fetch = vi.fn(async () => new Response('', { status: 503 }))
    vi.stubGlobal('fetch', fetch)
    await expect(getJson('/data/a.json')).rejects.toThrow()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('네트워크가 끊기면 한 번만 시도하고 실패한다', async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    vi.stubGlobal('fetch', fetch)
    await expect(getJson('https://services.swpc.noaa.gov/x.json')).rejects.toThrow()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('본문이 비었거나 JSON이 아니면 실패한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('')),
    )
    await expect(getJson('/data/a.json')).rejects.toThrow()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>offline</html>', { headers: { 'content-type': 'text/html' } })),
    )
    await expect(getJson('/data/a.json')).rejects.toThrow()
  })

  it('받은 signal을 요청에 넘긴다', async () => {
    const fetch = vi.fn(async (_url: string, _init?: RequestInit) => new Response('[]'))
    vi.stubGlobal('fetch', fetch)
    const controller = new AbortController()
    await getJson('/data/a.json', { signal: controller.signal })
    expect(fetch.mock.calls[0]?.[1]?.signal).toBe(controller.signal)
  })
})

describe('withTimeout', () => {
  it('바깥 신호가 멈추면 함께 멈춘다', () => {
    const controller = new AbortController()
    const signal = withTimeout(8_000, controller.signal)
    expect(signal.aborted).toBe(false)
    controller.abort()
    expect(signal.aborted).toBe(true)
  })

  it('이미 멈춘 신호를 받으면 바로 멈춘 상태다', () => {
    expect(withTimeout(8_000, AbortSignal.abort()).aborted).toBe(true)
  })

  it('시간이 지나면 멈춘다', async () => {
    const signal = withTimeout(10, new AbortController().signal)
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(signal.aborted).toBe(true)
  })
})
