import { defineStore } from 'pinia'
import { ref, watch } from 'vue'

import { isDateString, isFiniteNumber, isRecordOf, isString, readStorageList, writeStorage } from '@/shared/lib'

// 관측 기록 한 줄
export interface ObservationEntry {
  // 기록마다 다른 고유 번호
  id: string
  // 관측한 대상 이름
  targetName: string
  // 관측지 번호
  siteId: string
  // 시상(대기 안정도) 1~5
  seeing: number
  // 메모
  note: string
  // 기록한 시각(ISO 글자)
  loggedAt: string
}

// 일지를 저장하는 키
const STORAGE_KEY = 'btq:observation-log'

// 저장소에서 읽은 한 줄이 올바른 모양인지 검사합니다. 깨졌거나 이전 버전 형식인 줄은 버립니다.
// 저장 형식을 바꾸면 이 검사도 함께 바꿔야 합니다.
export const isObservationEntry = isRecordOf<ObservationEntry>({
  id: isString,
  targetName: isString,
  siteId: isString,
  seeing: isFiniteNumber,
  note: isString,
  loggedAt: isDateString,
})

// 관측 일지 스토어입니다. 기록은 이 브라우저(localStorage)에만 남습니다.
export const useObservationLog = defineStore('observation-log', () => {
  const entries = ref<ObservationEntry[]>(readStorageList(STORAGE_KEY, isObservationEntry))
  // add·remove가 매번 새 배열로 바꿔 끼우므로 깊은 감시 없이도 변화를 알 수 있습니다.
  watch(entries, (value) => writeStorage(STORAGE_KEY, value))

  // 기록을 맨 앞에 더합니다. id와 시각은 여기서 붙입니다(Omit: 그 두 필드를 뺀 타입).
  function add(entry: Omit<ObservationEntry, 'id' | 'loggedAt'>): void {
    // crypto.randomUUID(): 브라우저가 만들어 주는 겹치지 않는 번호
    entries.value = [{ ...entry, id: crypto.randomUUID(), loggedAt: new Date().toISOString() }, ...entries.value]
  }
  // 기록 하나를 지웁니다.
  function remove(id: string): void {
    entries.value = entries.value.filter((entry) => entry.id !== id)
  }
  // 파일에서 읽은 기록을 합칩니다. 더한 건수를 돌려줍니다.
  function importEntries(incoming: Omit<ObservationEntry, 'id'>[]): number {
    // 같은 기록인지는 "초 단위 시각 + 대상 + 메모"로 봅니다(내보낸 파일에는 id와 밀리초가 없음).
    const keyOf = (entry: Omit<ObservationEntry, 'id'>): string => `${entry.loggedAt.slice(0, 19)}|${entry.targetName}|${entry.note}`
    const seen = new Set(entries.value.map(keyOf))
    const fresh: ObservationEntry[] = []
    for (const entry of incoming) {
      const key = keyOf(entry)
      // 이미 있는 기록과 파일 안에서 겹치는 줄은 건너뜁니다(같은 파일을 두 번 가져와도 늘지 않게).
      if (seen.has(key)) continue
      seen.add(key)
      fresh.push({ ...entry, id: crypto.randomUUID() })
    }
    // 목록은 최근 기록이 위에 오므로 합친 뒤 시각 내림차순으로 다시 세웁니다(ISO 글자는 글자 비교가 곧 시각 비교).
    if (fresh.length) entries.value = [...fresh, ...entries.value].sort((a, b) => b.loggedAt.localeCompare(a.loggedAt))
    return fresh.length
  }
  return { entries, add, remove, importEntries }
})
