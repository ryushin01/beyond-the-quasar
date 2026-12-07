import { onMounted, watch } from 'vue'
// LocationQuery: 주소의 ?뒤 부분(쿼리)을 객체로 나타낸 타입
import { useRoute, useRouter, type LocationQuery } from 'vue-router'

import { CATEGORIES, EMPTY_FILTER, MISSIONS, ORBITS, type SatelliteFilter } from '@/entities/satellite'

import { useSatelliteFilter } from './filter'

// 필터가 주소에서 쓰는 쿼리 이름들. 다른 기능의 쿼리(?sat= 등)와 구분할 때 씁니다.
const FILTER_KEYS = ['q', 'category', 'mission', 'orbit', 'owner', 'dualUse'] as const

// "a,b,c" 모양의 쿼리 값을 배열로 바꿉니다. 같은 이름이 여러 번 오면(배열) 첫 번째만 씁니다.
const listOf = (value: LocationQuery[string] | undefined): string[] => {
  const raw = Array.isArray(value) ? value[0] : value
  // filter(Boolean): 빈 글자를 걸러 냅니다("a,,b" 대비).
  return raw ? raw.split(',').filter(Boolean) : []
}
// 허용 목록에 있는 값만 남깁니다. (value): value is T → 남은 값의 타입을 T로 좁혀 줍니다.
const allowed = <T extends string>(values: string[], list: readonly T[]): T[] =>
  values.filter((value): value is T => (list as readonly string[]).includes(value))

// 주소의 쿼리를 필터로 바꿉니다.
// [보안] 주소는 누구나 마음대로 바꿀 수 있으므로 허용 목록에 있는 값만 받습니다.
// 관심 위성(watchedOnly)은 개인 설정이라 주소에 넣지 않습니다.
export function queryToFilter(query: LocationQuery): SatelliteFilter {
  const text = Array.isArray(query.q) ? query.q[0] : query.q
  return {
    ...EMPTY_FILTER,
    query: text ?? '',
    categories: allowed(listOf(query.category), CATEGORIES),
    missions: allowed(listOf(query.mission), MISSIONS),
    orbits: allowed(listOf(query.orbit), ORBITS),
    // 운영 주체는 스냅샷에 따라 달라져 허용 목록이 없습니다. 화면에서는 글자로만 비교·표시합니다.
    owners: listOf(query.owner),
    dualUseOnly: query.dualUse === '1',
  }
}

// 필터를 주소의 쿼리로 바꿉니다. 비어 있는 조건은 넣지 않아 주소를 짧게 유지합니다.
export function filterToQuery(filter: SatelliteFilter): Record<string, string> {
  const query: Record<string, string> = {}
  if (filter.query) query.q = filter.query
  if (filter.categories.length) query.category = filter.categories.join(',')
  if (filter.missions.length) query.mission = filter.missions.join(',')
  if (filter.orbits.length) query.orbit = filter.orbits.join(',')
  if (filter.owners.length) query.owner = filter.owners.join(',')
  if (filter.dualUseOnly) query.dualUse = '1'
  return query
}

// 쿼리에서 필터 항목만 뺀 나머지(다른 기능의 쿼리는 지키려고)
const withoutFilter = (query: LocationQuery): LocationQuery =>
  Object.fromEntries(Object.entries(query).filter(([key]) => !(FILTER_KEYS as readonly string[]).includes(key)))

// 두 필터가 "주소로 보면 같은지" 비교하기 위한 글자입니다.
// 이 값으로 비교해야 주소 → 필터 → 주소로 끝없이 서로 고치는 일(무한 반복)이 생기지 않습니다.
const signature = (filter: SatelliteFilter): string => JSON.stringify(filterToQuery(filter))

// 필터와 주소를 서로 맞추는 컴포저블입니다. 필터를 건 상태 그대로 링크를 공유할 수 있습니다.
export function useFilterUrlSync(): void {
  const route = useRoute()
  const router = useRouter()
  const store = useSatelliteFilter()
  // 이 컴포저블을 부른 화면의 경로. 다른 화면으로 떠난 뒤에는 주소를 건드리지 않으려고 기억해 둡니다.
  const path = route.path

  // 주소에 필터 쿼리가 하나라도 있는지
  const hasFilterInUrl = (): boolean => FILTER_KEYS.some((key) => key in route.query)

  // 필터가 담긴 주소로 들어왔으면 그 값이 우선이고, 아니면 이전 화면에서 고른 필터를 유지합니다.
  if (hasFilterInUrl()) Object.assign(store.filter, queryToFilter(route.query))

  // 필터 → 주소
  function writeUrl(): void {
    // 화면을 떠났거나, 이미 같으면 아무것도 하지 않습니다.
    if (route.path !== path || signature(store.filter) === signature(queryToFilter(route.query))) return
    // replace: 방문 기록을 쌓지 않고 주소만 바꿉니다(칩을 누를 때마다 뒤로 가기가 늘어나지 않게).
    void router.replace({ query: { ...withoutFilter(route.query), ...filterToQuery(store.filter) } })
  }

  // 화면에 붙은 뒤 한 번, 그리고 필터가 바뀔 때마다 주소를 씁니다(deep: 안쪽 필드의 변화도 감지).
  onMounted(writeUrl)
  watch(() => store.filter, writeUrl, { deep: true })

  // 주소 → 필터: 같은 화면에서 주소만 바뀐 경우(메뉴를 다시 누름, 뒤로 가기)
  watch(
    () => route.query,
    (query) => {
      if (route.path !== path || signature(queryToFilter(query)) === signature(store.filter)) return
      Object.assign(store.filter, queryToFilter(query))
    },
  )
}
