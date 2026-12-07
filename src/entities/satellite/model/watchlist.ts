import { defineStore } from 'pinia'
import { ref, watch } from 'vue'

import { isInteger, readStorageList, writeStorage } from '@/shared/lib'

// 관심 위성 목록을 저장하는 키
const STORAGE_KEY = 'btq:watchlist'

// 사용자가 별표로 표시한 관심 위성 목록입니다. 이 브라우저에만 저장합니다.
export const useWatchlist = defineStore('watchlist', () => {
  // NORAD 번호 목록. 저장된 값 가운데 정수인 것만 살립니다.
  const ids = ref<number[]>(readStorageList(STORAGE_KEY, isInteger))

  // 목록이 바뀌면 저장합니다. toggle이 매번 "새 배열"로 바꿔 끼우므로 깊은 감시(deep) 없이도 변화를 알 수 있습니다.
  watch(ids, (value) => writeStorage(STORAGE_KEY, value))

  // 관심 위성인지
  const has = (id: number): boolean => ids.value.includes(id)
  // 있으면 빼고, 없으면 넣습니다.
  function toggle(id: number): void {
    ids.value = has(id) ? ids.value.filter((item) => item !== id) : [...ids.value, id]
  }

  return { ids, has, toggle }
})
