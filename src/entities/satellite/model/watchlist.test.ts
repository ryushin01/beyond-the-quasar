// watchlist 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 관심 위성 목록의 추가·제거·저장과, 저장된 값이 깨졌을 때의 복구를 확인합니다.

import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'

import { useWatchlist } from './watchlist'

describe('useWatchlist', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('토글하면 추가와 제거를 하고 저장한다', async () => {
    const store = useWatchlist()
    store.toggle(25544)
    expect(store.has(25544)).toBe(true)
    await nextTick()
    expect(JSON.parse(localStorage.getItem('btq:watchlist')!)).toEqual([25544])
    store.toggle(25544)
    expect(store.has(25544)).toBe(false)
  })

  it('저장된 값이 잘못되어도 빈 목록으로 시작한다', () => {
    localStorage.setItem('btq:watchlist', '{"bad":true}')
    expect(useWatchlist().ids).toEqual([])
  })
})
