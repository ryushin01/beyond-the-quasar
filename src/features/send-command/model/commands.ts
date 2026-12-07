// useMutation: "보내기" 같은 변경 작업의 진행 상태(보내는 중·성공·실패)를 관리해 주는 TanStack Query 함수입니다.
import { useMutation } from '@tanstack/vue-query'
import { defineStore } from 'pinia'
import { ref, watch } from 'vue'

import { isDateString, isFiniteNumber, isInteger, isOneOf, isRecordOf, isString, orNull, readStorageList, writeStorage } from '@/shared/lib'

// 보낼 수 있는 명령의 허용 목록: 응답 확인, 자료 수신, 자세 유지, 안전 모드
export const COMMANDS = ['ping', 'downlink', 'attitude-hold', 'safe-mode'] as const
export type CommandType = (typeof COMMANDS)[number]

// 명령 요청
export interface CommandRequest {
  noradId: number
  satelliteName: string
  command: CommandType
  // 메모
  note: string
  // 전송 시점의 지상국-위성 거리(km). 교신 범위 밖이면 null
  rangeKm: number | null
}

// 명령 결과(요청 + 응답 정보)
export interface CommandResult extends CommandRequest {
  id: string
  // 보낸 시각(ISO 글자)
  sentAt: string
  // ack: 응답 받음, queued: 교신 범위 밖이라 대기열에 넣음
  state: 'ack' | 'queued'
  // 응답까지 걸린 시간(ms). 대기 중이면 null
  latencyMs: number | null
}

// 저장소에서 읽은 기록 한 줄이 올바른 모양인지 검사합니다. 깨졌거나 이전 버전 형식인 줄은 버립니다.
export const isCommandResult = isRecordOf<CommandResult>({
  id: isString,
  sentAt: isDateString,
  state: isOneOf(['ack', 'queued'] as const),
  latencyMs: orNull(isFiniteNumber),
  noradId: isInteger,
  satelliteName: isString,
  command: isOneOf(COMMANDS),
  note: isString,
  rangeKm: orNull(isFiniteNumber),
})

// 빛의 속도(km/s). 전파가 위성까지 다녀오는 시간을 계산합니다.
const SPEED_OF_LIGHT_KM_S = 299_792
// 명령 기록을 저장하는 키
const STORAGE_KEY = 'btq:command-log'
// 기록은 최근 30개까지만 남깁니다.
const LOG_LIMIT = 30
// 위성 안에서 명령을 처리하는 데 걸린다고 가정한 시간(시뮬레이션 값)
const PROCESSING_MS = 700

// 응답까지 걸리는 시간(ms) = 전파의 왕복 시간 + 위성의 처리 시간
export function acknowledgementDelayMs(rangeKm: number): number {
  return Math.round(((2 * rangeKm) / SPEED_OF_LIGHT_KM_S) * 1000 + PROCESSING_MS)
}

// 명령 전송을 흉내 냅니다. 실제 전송은 없고, 거리로 계산한 시간만큼 기다린 뒤 응답을 돌려줍니다.
// wait를 인자로 받아 테스트에서는 기다리지 않는 가짜를 넣을 수 있습니다.
export async function simulateUplink(
  request: CommandRequest,
  wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
): Promise<CommandResult> {
  // 교신 범위 밖이면 0.3초 뒤 "대기열에 넣음"으로 답합니다.
  const delay = request.rangeKm === null ? 300 : acknowledgementDelayMs(request.rangeKm)
  await wait(delay)
  return {
    ...request,
    id: crypto.randomUUID(),
    sentAt: new Date().toISOString(),
    state: request.rangeKm === null ? 'queued' : 'ack',
    latencyMs: request.rangeKm === null ? null : delay,
  }
}

// 명령 기록 스토어(이 브라우저에만 저장)
export const useCommandLog = defineStore('command-log', () => {
  const entries = ref<CommandResult[]>(readStorageList(STORAGE_KEY, isCommandResult).slice(0, LOG_LIMIT))
  // add·clear가 새 배열로 바꿔 끼우므로 깊은 감시 없이도 변화를 알 수 있습니다.
  watch(entries, (value) => writeStorage(STORAGE_KEY, value))

  // 새 기록을 맨 앞에 넣고 30개를 넘는 오래된 것은 버립니다.
  function add(entry: CommandResult): void {
    entries.value = [entry, ...entries.value].slice(0, LOG_LIMIT)
  }
  // 기록을 모두 지웁니다.
  function clear(): void {
    entries.value = []
  }
  return { entries, add, clear }
})

// 명령을 보내는 컴포저블입니다. 성공하면 결과를 기록에 더합니다.
export function useSendCommand() {
  const log = useCommandLog()
  return useMutation({
    mutationFn: (request: CommandRequest) => simulateUplink(request),
    onSuccess: (result) => log.add(result),
  })
}
