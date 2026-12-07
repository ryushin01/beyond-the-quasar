import { defineStore } from 'pinia'
import { ref, watch } from 'vue'

import { isInteger, readStorage, writeStorage } from '@/shared/lib'

// 추적 중인 위성 번호를 저장하는 키
const STORAGE_KEY = 'btq:tracked'
// 처음 온 사람에게 보여 줄 기본 위성: 국제우주정거장
const ISS_NORAD_ID = 25544

// 관제 화면에서 추적 중인 위성을 기억하는 스토어입니다.
export const useTracking = defineStore('tracking', () => {
  // 저장된 번호가 정수가 아니면(손상) 기본값으로 시작합니다.
  const trackedId = ref(readStorage(STORAGE_KEY, ISS_NORAD_ID, isInteger))
  // 바뀔 때마다 저장해, 다시 열어도 같은 위성을 추적합니다.
  watch(trackedId, (id) => writeStorage(STORAGE_KEY, id))
  return { trackedId }
})
