// useQuery: 서버 데이터를 받아 캐시하고 "받는 중·실패·성공" 상태를 관리해 주는 TanStack Query 함수입니다.
import { useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import { getJson } from '@/shared/api'
import { HOUR_MS } from '@/shared/lib'

import { toCloseApproach, type CloseApproach } from '../lib/approach'

// 검사를 마친 스냅샷의 모양
interface Snapshot {
  // 스냅샷을 받은 시각(ISO 글자)
  fetchedAt: string
  // 자료 출처
  source: string
  // 근접 접근 목록
  approaches: CloseApproach[]
}

// 저장소에 함께 올린 스냅샷 파일을 받습니다. 외부(NASA)로는 요청하지 않습니다.
// { signal }은 Vue Query가 넘겨주는 취소 신호입니다(화면을 떠나면 요청을 멈춤).
async function fetchSnapshot({ signal }: { signal?: AbortSignal } = {}): Promise<Snapshot> {
  // BASE_URL: 앱이 올라간 기준 경로(보통 '/')
  const body = await getJson<{ fetchedAt?: unknown; source?: unknown; approaches?: unknown }>(
    `${import.meta.env.BASE_URL}data/neo-snapshot.json`,
    { signal },
  )
  // 배열이면 줄마다 검사해 바꾸고, 모양이 틀린 줄(null)은 걸러 냅니다.
  // (item): item is CloseApproach → filter 뒤의 타입에서 null을 빼 주는 타입 가드입니다.
  const approaches = Array.isArray(body.approaches)
    ? body.approaches.map(toCloseApproach).filter((item): item is CloseApproach => item !== null)
    : []
  return { fetchedAt: String(body.fetchedAt ?? ''), source: String(body.source ?? ''), approaches }
}

// NASA/JPL 근접 접근 자료의 주간 스냅샷(public/data/neo-snapshot.json, `bun run data:neo`)을 쓰는 컴포저블입니다.
// active가 참이 된 뒤에만 받습니다(패널이 화면에 들어온 뒤).
export function useCloseApproaches(active: Ref<boolean>) {
  const query = useQuery({
    // 캐시 이름표. 같은 키를 쓰는 곳은 같은 데이터를 함께 씁니다.
    queryKey: ['close-approaches'],
    // 실제로 데이터를 받는 함수
    queryFn: fetchSnapshot,
    // 참일 때만 요청합니다(ref를 넘기면 값이 바뀔 때 자동으로 반응).
    enabled: active,
    // 6시간 동안은 "신선하다"고 보고 다시 받지 않습니다.
    staleTime: 6 * HOUR_MS,
  })
  // 받은 시각을 Date로. 날짜로 읽을 수 없으면 null
  const fetchedAt = computed(() => {
    const date = query.data.value ? new Date(query.data.value.fetchedAt) : null
    return date && !Number.isNaN(date.getTime()) ? date : null
  })
  return {
    // 아직 받지 못했으면 빈 목록
    approaches: computed(() => query.data.value?.approaches ?? []),
    fetchedAt,
    // 처음 받는 중인지
    isPending: query.isPending,
    // "처음 받기"가 실패했는지(이미 받은 뒤의 다시 받기 실패는 오류로 보지 않음)
    isError: query.isLoadingError,
    // 다시 받기 단추가 부를 함수
    refetch: query.refetch,
  }
}
