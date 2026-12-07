import { useQuery } from '@tanstack/vue-query'
// useNow: 반응형 "현재 시각". useIntervalFn: 일정 간격으로 함수를 부르고 알아서 정리해 주는 타이머
import { useIntervalFn, useNow } from '@vueuse/core'
import { computed } from 'vue'

import { getJson } from '@/shared/api'
import { HOUR_MS, isInteger, isOneOf, isRecordOf, isString } from '@/shared/lib'

import { staleSnapshotDays } from '../lib/freshness'
import { classifyOrbit, tleEpoch } from '../lib/orbit'
import { CATEGORIES, MISSIONS, type Satellite, type SatelliteRecord, type Snapshot } from './types'

// 위성 한 줄이 "계산과 화면에 꼭 필요한 값"을 갖췄는지 검사합니다.
// 번호·이름·TLE 두 줄이 없으면 궤도를 계산할 수 없고, 분류·임무가 허용 목록 밖이면 번역 키가 없어 화면이 깨집니다.
// 나머지(발사일, 고도 등)는 없어도 줄표로 보여 주므로 여기서 따지지 않습니다.
const isUsableRecord = isRecordOf<Pick<SatelliteRecord, 'noradId' | 'name' | 'line1' | 'line2' | 'category' | 'mission'>>({
  noradId: isInteger,
  name: isString,
  line1: isString,
  line2: isString,
  category: isOneOf(CATEGORIES),
  mission: isOneOf(MISSIONS),
})

// 저장소에 함께 올린 스냅샷 파일을 받습니다. TLE는 텍스트 파일이 아니라 JSON 안의 line1·line2 글자로 들어 있습니다.
// 받은 파일도 외부 입력이므로 모양을 확인합니다. 목록이 아니면 실패로, 깨진 줄은 그 줄만 버립니다.
async function fetchSnapshot({ signal }: { signal?: AbortSignal } = {}): Promise<Snapshot> {
  const body = await getJson<{ fetchedAt?: unknown; source?: unknown; satellites?: unknown }>(
    `${import.meta.env.BASE_URL}data/tle-snapshot.json`,
    { signal },
  )
  if (!Array.isArray(body.satellites)) throw new Error('Satellite snapshot has no satellite list')
  return {
    fetchedAt: String(body.fetchedAt ?? ''),
    source: String(body.source ?? ''),
    // 검사를 통과한 줄만 남깁니다. 통과한 줄은 스냅샷 생성 스크립트가 만든 모양 그대로라고 봅니다.
    satellites: body.satellites.filter((record): record is SatelliteRecord => isUsableRecord(record)),
  }
}

// 스냅샷의 줄마다 계산 값(궤도 종류, 기원 시각)을 붙여 앱에서 쓰는 위성으로 만듭니다.
function toSatellites(snapshot: Snapshot): Satellite[] {
  return snapshot.satellites.map((record) => ({
    // ...record: 원래 필드를 그대로 펼쳐 넣고
    ...record,
    // 두 값을 더합니다.
    orbit: classifyOrbit(record.line2),
    epoch: tleEpoch(record.line1),
  }))
}

// 위성 목록을 받아 오는 컴포저블입니다. 여러 화면이 불러도 queryKey가 같아 한 번만 받고 함께 씁니다.
export function useSatelliteCatalog() {
  const query = useQuery({
    queryKey: ['satellite-catalog'],
    queryFn: fetchSnapshot,
    // 화면을 며칠씩 열어 두어도 주간 갱신된 스냅샷을 받도록, 6시간이 지나면 다음 진입·창 복귀 때 다시 받습니다.
    staleTime: 6 * HOUR_MS,
  })
  // 받은 스냅샷을 위성 목록으로. computed라서 스냅샷이 바뀔 때만 다시 계산합니다.
  const satellites = computed<Satellite[]>(() => (query.data.value ? toSatellites(query.data.value) : []))
  // 스냅샷을 받은 시각
  const fetchedAt = computed(() => (query.data.value ? new Date(query.data.value.fetchedAt) : null))
  // 화면을 열어 둔 채 날이 바뀌어도 "오래됨" 경고를 다시 판단하도록 1시간마다 현재 시각을 갱신합니다.
  const now = useNow({ scheduler: (tick) => useIntervalFn(tick, HOUR_MS) })
  // 스냅샷이 오래됐으면 지난 날수(화면 경고용), 아니면 null
  const staleDays = computed(() => staleSnapshotDays(fetchedAt.value, now.value))
  // isLoadingError: "처음 받기"가 실패했을 때만 참입니다.
  // 이미 받은 뒤의 다시 받기(창 복귀 등)가 실패하면 받아 둔 스냅샷을 계속 씁니다.
  return { satellites, fetchedAt, staleDays, isPending: query.isPending, isError: query.isLoadingError, refetch: query.refetch }
}
