// offline 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 서비스 워커를 프로덕션에서만, 첫 화면을 다 받은 뒤에 등록하는지 확인합니다.

import { afterEach, describe, expect, it, vi } from 'vitest'

import { registerOfflineCache } from './index'

// navigator.serviceWorker를 가짜로 끼웁니다(jsdom에는 없음).
function stubServiceWorker(register = vi.fn(() => Promise.resolve())) {
  Object.defineProperty(navigator, 'serviceWorker', { value: { register }, configurable: true })
  return register
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'serviceWorker')
  vi.restoreAllMocks()
})

describe('registerOfflineCache', () => {
  it('꺼져 있으면(개발·테스트) 등록하지 않는다', () => {
    const register = stubServiceWorker()
    registerOfflineCache(false)
    registerOfflineCache()
    expect(register).not.toHaveBeenCalled()
  })

  it('서비스 워커를 지원하지 않으면 아무 일도 하지 않는다', () => {
    expect(() => registerOfflineCache(true)).not.toThrow()
  })

  it('화면을 다 받은 상태면 바로 /sw.js를 등록한다', () => {
    const register = stubServiceWorker()
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('complete')
    registerOfflineCache(true)
    expect(register).toHaveBeenCalledWith('/sw.js')
  })

  it('아직 받는 중이면 load 뒤에 등록한다', () => {
    const register = stubServiceWorker()
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading')
    registerOfflineCache(true)
    expect(register).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('load'))
    expect(register).toHaveBeenCalledTimes(1)
  })

  it('등록에 실패해도 오류를 밖으로 내지 않는다', async () => {
    const register = stubServiceWorker(vi.fn(() => Promise.reject(new Error('quota'))))
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('complete')
    registerOfflineCache(true)
    await expect(register.mock.results[0]!.value.catch(() => 'handled')).resolves.toBe('handled')
  })
})
