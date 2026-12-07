// usePreferredReducedMotion: OS의 "동작 줄이기" 설정을 반응형으로 알려 주는 VueUse 함수입니다.
import { usePreferredReducedMotion } from '@vueuse/core'
import { computed, ref, watchEffect } from 'vue'

import { isBoolean, readStorage, writeStorage } from '../lib/storage'

// 사용자가 누른 "모션 정지" 상태를 저장하는 키
const STORAGE_KEY = 'btq:motion-paused'
// 사용자가 모션을 멈췄는지. 모듈 맨 위에 두어 앱 전체가 같은 값을 함께 봅니다(전역 상태).
const userPaused = ref(readStorage(STORAGE_KEY, false, isBoolean))
// 아래의 동기화(watchEffect)를 한 번만 걸기 위한 깃발
let synced = false

// 모션(애니메이션)을 틀어도 되는지 알려 주는 컴포저블입니다.
// OS의 동작 줄이기 설정과 사용자의 정지 버튼을 합쳐 판단합니다.
export function useMotionPreference() {
  // 'reduce'면 OS에서 동작 줄이기를 켠 것
  const reduced = usePreferredReducedMotion()
  // 둘 다 아닐 때만 모션 허용. computed라서 재료가 바뀌면 자동으로 다시 계산됩니다.
  const enabled = computed(() => reduced.value !== 'reduce' && !userPaused.value)

  // 여러 컴포넌트가 이 함수를 불러도 동기화는 처음 한 번만 겁니다.
  if (!synced) {
    synced = true
    // watchEffect: 안에서 읽은 반응형 값이 바뀔 때마다 다시 실행됩니다.
    watchEffect(() => {
      // <html data-motion="on|off">: CSS가 이 속성을 보고 연출을 켜고 끕니다.
      document.documentElement.dataset.motion = enabled.value ? 'on' : 'off'
      // 사용자의 선택을 저장해 다음 방문에도 유지합니다.
      writeStorage(STORAGE_KEY, userPaused.value)
    })
  }

  // 정지 버튼이 부르는 함수: 켜짐 ↔ 꺼짐을 뒤집습니다.
  function toggle(): void {
    userPaused.value = !userPaused.value
  }

  return { enabled, reduced, userPaused, toggle }
}

// 프리로더(첫 로딩 화면)가 끝났음을 알리는 신호입니다. 첫 화면 연출은 이 값이 참이 된 뒤에 시작합니다.
export const introDone = ref(false)
