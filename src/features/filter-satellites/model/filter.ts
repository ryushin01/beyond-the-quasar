import { defineStore } from 'pinia'
// reactive: 객체 전체를 반응형으로 만듭니다(ref와 달리 .value 없이 필드를 바로 읽고 씀).
import { computed, reactive } from 'vue'

import {
  EMPTY_FILTER,
  filterSatellites,
  useWatchlist,
  type Category,
  type Mission,
  type OrbitClass,
  type Satellite,
  type SatelliteFilter,
} from '@/entities/satellite'

// 목록에 값이 있으면 빼고, 없으면 넣은 "새 배열"을 돌려줍니다(원본을 고치지 않음).
function toggled<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

// 위성 필터 조건을 관리하는 스토어입니다. 관제와 카탈로그 화면이 같은 조건을 함께 씁니다.
export const useSatelliteFilter = defineStore('satellite-filter', () => {
  // { ...EMPTY_FILTER }: 빈 필터를 "복사"해서 시작합니다(원본 상수를 고치지 않게).
  const filter = reactive<SatelliteFilter>({ ...EMPTY_FILTER })
  const watchlist = useWatchlist()

  // 조건이 하나라도 걸려 있는지("초기화" 단추를 보일지 정함)
  const isActive = computed(
    () =>
      filter.query !== '' ||
      filter.dualUseOnly ||
      filter.watchedOnly ||
      filter.categories.length + filter.missions.length + filter.orbits.length + filter.owners.length > 0,
  )

  // 칩을 누를 때마다 그 값을 넣거나 뺍니다.
  function toggleCategory(value: Category): void {
    filter.categories = toggled(filter.categories, value)
  }
  function toggleMission(value: Mission): void {
    filter.missions = toggled(filter.missions, value)
  }
  function toggleOrbit(value: OrbitClass): void {
    filter.orbits = toggled(filter.orbits, value)
  }
  function toggleOwner(value: string): void {
    filter.owners = toggled(filter.owners, value)
  }
  // 모든 조건을 지웁니다. Object.assign으로 같은 객체의 필드만 덮어써 반응성을 유지합니다.
  function reset(): void {
    Object.assign(filter, EMPTY_FILTER)
  }

  // 지금 조건과 관심 위성 목록을 적용해 걸러 낸 목록을 돌려줍니다.
  const apply = (satellites: Satellite[]): Satellite[] => filterSatellites(satellites, filter, watchlist.ids)

  return { filter, isActive, apply, toggleCategory, toggleMission, toggleOrbit, toggleOwner, reset }
})
