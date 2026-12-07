// orbit.worker 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 워커 파일을 그대로 불러와(jsdom에서는 self가 window) 받은 일감의 답을 같은 번호로 돌려주는지 확인합니다.

import { afterEach, describe, expect, it, vi } from 'vitest'

import { ISS_FIXTURE } from '../model/fixtures'
import { passesJob, toTle } from './jobs'

afterEach(() => vi.restoreAllMocks())

describe('orbit.worker', () => {
  it('일감을 계산해 요청 번호와 함께 돌려준다', async () => {
    const post = vi.spyOn(self, 'postMessage').mockImplementation(() => {})
    await import('./orbit.worker')
    const job = {
      kind: 'passes',
      tle: toTle(ISS_FIXTURE),
      site: { latitude: 36.35, longitude: 127.38, elevationM: 70 },
      fromMs: Date.parse('2026-11-05T12:00:00Z'),
    } as const
    self.dispatchEvent(new MessageEvent('message', { data: { id: 7, job } }))
    expect(post).toHaveBeenCalledWith({ id: 7, result: passesJob(job) })
  })
})
