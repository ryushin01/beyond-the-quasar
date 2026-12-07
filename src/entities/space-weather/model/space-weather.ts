import { useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import { getJson, withTimeout } from '@/shared/api'
import { MINUTE_MS } from '@/shared/lib'

import { parseKp, parseScales, type SpaceWeather } from '../lib/parse'

// 이 앱이 실행 중에 밖으로 요청하는 유일한 주소들입니다(NOAA 우주기상예보센터의 공개 JSON).
const SCALES_URL = 'https://services.swpc.noaa.gov/products/noaa-scales.json'
const KP_URL = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json'
// NOAA가 8초 안에 답하지 않으면 기다리지 않고 스냅샷으로 넘어갑니다.
const LIVE_TIMEOUT_MS = 8_000

// 화면에 보여 줄 우주 기상과, 그 값이 실시간(NOAA)인지 저장소의 스냅샷인지를 함께 담습니다.
export interface SpaceWeatherResult {
  weather: SpaceWeather
  // 스냅샷을 받은 시각. 실시간 값이면 null
  snapshotAt: Date | null
}

// NOAA에서 실시간 값을 받습니다. 실패하면 예외를 던집니다.
async function fetchLive(querySignal?: AbortSignal): Promise<SpaceWeather> {
  // 두 요청이 시간 제한 하나를 함께 씁니다(둘 중 늦은 쪽까지 합쳐 8초).
  const signal = withTimeout(LIVE_TIMEOUT_MS, querySignal)
  // Promise.all: 두 요청을 동시에 보내고 둘 다 끝나기를 기다립니다(차례로 보내는 것보다 빠름).
  const [scales, kp] = await Promise.all([getJson(SCALES_URL, { signal }), getJson(KP_URL, { signal })])
  // 형식이 다르면 parse 함수가 예외를 던집니다.
  return { ...parseScales(scales), kp: parseKp(kp) }
}

// 저장소에 함께 올린 스냅샷(public/data/space-weather-snapshot.json, `bun run data:space-weather`로 주간 갱신)을 받습니다.
async function fetchSnapshot(signal?: AbortSignal): Promise<SpaceWeatherResult> {
  const body = await getJson(`${import.meta.env.BASE_URL}data/space-weather-snapshot.json`, { signal })
  if (typeof body !== 'object' || body === null) throw new Error('Space weather snapshot is not an object')
  // 필드를 꺼낼 수 있게 타입만 정해 주고(값은 unknown), 아래 parse 함수가 검사합니다.
  const { scales, kp, fetchedAt } = body as { scales?: unknown; kp?: unknown; fetchedAt?: unknown }
  const at = new Date(String(fetchedAt ?? ''))
  // 받은 시각을 읽을 수 없으면 1970년으로 두어 "아주 오래된 스냅샷"으로 표시되게 합니다.
  return { weather: { ...parseScales(scales), kp: parseKp(kp) }, snapshotAt: Number.isNaN(at.getTime()) ? new Date(0) : at }
}

// 먼저 NOAA에서 받고, 받지 못하면(오프라인·차단·시간 초과·형식 오류) 스냅샷을 돌려줍니다.
// 그래서 인터넷이 끊겨도 패널이 비지 않습니다.
export async function fetchSpaceWeather({ signal }: { signal?: AbortSignal } = {}): Promise<SpaceWeatherResult> {
  try {
    return { weather: await fetchLive(signal), snapshotAt: null }
  } catch {
    return fetchSnapshot(signal)
  }
}

// 우주 기상을 받아 오는 컴포저블입니다.
// - NOAA의 공개 JSON을 브라우저에서 바로 받습니다(CORS 허용, public/_headers의 CSP connect-src에 등록).
// - 받지 못하면 스냅샷으로 대신하고 snapshotAt으로 알립니다.
// - active가 참이 된 뒤에만 받습니다(패널이 화면에 들어온 뒤). 보지 않는 사람은 외부 요청을 하지 않습니다.
export function useSpaceWeather(active: Ref<boolean>) {
  const query = useQuery({
    queryKey: ['space-weather'],
    queryFn: fetchSpaceWeather,
    enabled: active,
    // 10분 동안은 다시 받지 않습니다.
    staleTime: 10 * MINUTE_MS,
    // NOAA는 1~3분마다 갱신하지만 등급은 천천히 바뀝니다. 화면을 보고 있는 동안 15분마다 다시 받습니다
    // (스냅샷을 보여 주고 있었다면 이때 실시간으로 바뀜).
    refetchInterval: 15 * MINUTE_MS,
    // 실패하면 한 번만 더 시도합니다.
    retry: 1,
  })
  return {
    weather: computed(() => query.data.value?.weather ?? null),
    snapshotAt: computed(() => query.data.value?.snapshotAt ?? null),
    isPending: query.isPending,
    // 실시간과 스냅샷을 "모두" 받지 못했을 때만 오류로 봅니다. 다시 받기 실패에는 받아 둔 값을 계속 보여 줍니다.
    isError: query.isLoadingError,
    refetch: query.refetch,
  }
}
