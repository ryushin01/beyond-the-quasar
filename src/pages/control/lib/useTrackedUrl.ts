import { watch, type Ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useTracking, type Satellite } from '@/entities/satellite'

// 추적 위성과 주소(?sat=NORAD번호)를 서로 맞추는 컴포저블입니다. 주소만 공유해도 같은 위성을 보게 됩니다.
// 목록에 없는 번호가 주소에 오면 무시하고, 주소를 지금 추적 중인 위성으로 고칩니다.
export function useTrackedUrl(satellites: Ref<Satellite[]>, trackedId: Ref<number | null>): void {
  const route = useRoute()
  const router = useRouter()
  const tracking = useTracking()
  // 이 화면의 경로. 다른 화면으로 떠난 뒤에는 주소를 건드리지 않으려고 기억해 둡니다.
  const path = route.path

  // 주소 → 추적 위성. 주소 값은 누구나 바꿀 수 있어, 정수이고 실제로 있는 위성일 때만 받습니다.
  const applyUrl = (): void => {
    const id = Number(route.query.sat)
    if (Number.isInteger(id) && satellites.value.some((item) => item.noradId === id)) tracking.trackedId = id
  }

  // 추적 위성 → 주소. 이미 같으면 쓰지 않습니다(서로 끝없이 고치는 일을 막음).
  function writeUrl(id: number | null): void {
    if (id === null || route.path !== path || route.query.sat === String(id)) return
    void router.replace({ query: { ...route.query, sat: String(id) } })
  }

  // 위성 목록이 준비되어야 번호가 있는지 확인할 수 있습니다. 준비되면 주소를 먼저 읽고, 그다음 주소를 씁니다.
  watch(
    () => satellites.value.length,
    (count) => {
      if (!count) return
      applyUrl()
      writeUrl(trackedId.value)
    },
    { immediate: true },
  )
  // 추적 위성이 바뀌면 주소를 고칩니다.
  watch(trackedId, writeUrl)
  // 같은 화면에서 주소만 바뀌면(뒤로 가기 등) 추적 위성을 고칩니다.
  watch(
    () => route.query.sat,
    () => {
      if (route.path === path) applyUrl()
    },
  )
}
