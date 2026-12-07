// useIntersectionObserver: 요소가 화면에 보이는지 알려 줍니다. useEventListener: 이벤트를 걸고 알아서 풀어 줍니다.
import { useEventListener, useIntersectionObserver } from '@vueuse/core'
// onScopeDispose: 이 컴포저블을 부른 컴포넌트(반응형 범위)가 사라질 때 실행할 정리 함수를 등록합니다.
import { onScopeDispose, watch } from 'vue'

import { useMotionPreference } from './preference'

// useVisibleFrameLoop에 넘기는 옵션
export interface FrameLoopOptions {
  // 루프가 도는 동안 매 프레임 불립니다. now는 밀리초 시각입니다.
  onFrame: (now: number) => void
  // 멈출 때(화면 밖, 탭 숨김, 모션 꺼짐) 정지 화면 한 장을 그립니다. 없으면 onFrame을 한 번 부릅니다.
  onStill?: (now: number) => void
  // 루프를 돌릴지 정하는 추가 조건(반응형으로 지켜봄). 기본값은 "모션 허용 상태"입니다.
  active?: () => boolean
  // 화면 안으로 들어오거나 나갈 때 불립니다.
  onVisible?: (visible: boolean) => void
  // 루프를 (다시) 시작하기 직전에 불립니다(시계 초기화 등).
  onPlay?: () => void
  // 첫 관찰 결과가 오기 전에 "보인다"고 볼지
  initiallyVisible?: boolean
  // 요소가 얼마나 보여야 "보인다"고 할지(0~1)
  threshold?: number
}

// 관찰할 요소의 타입입니다. useIntersectionObserver가 받는 형식을 그대로 빌려 옵니다(ref, useTemplateRef 결과 등).
type Target = Parameters<typeof useIntersectionObserver>[0]

// "화면에 보이고 + 탭이 열려 있고 + 모션이 허용될 때"만 requestAnimationFrame 루프를 돌리는 컴포저블입니다.
// 셋 중 하나라도 아니면 루프를 멈추고 정지 화면 한 장만 그립니다. 보이지 않는 캔버스를 그리느라 배터리를 쓰지 않습니다.
export function useVisibleFrameLoop(target: Target, options: FrameLoopOptions) {
  const { enabled } = useMotionPreference()
  // 돌릴 조건: 옵션으로 받았으면 그것, 아니면 모션 허용 상태
  const active = options.active ?? (() => enabled.value)
  // 정지 화면을 그릴 함수
  const still = options.onStill ?? options.onFrame
  // 지금 화면에 보이는지
  let visible = options.initiallyVisible ?? true
  // 예약한 프레임 번호. 0이면 "돌지 않는 중"이라는 뜻으로 씁니다.
  let frame = 0

  // 한 프레임을 그리고 다음 프레임을 예약합니다.
  function loop(now: number): void {
    options.onFrame(now)
    // onFrame 안에서 stop()이 불렸다면(frame이 0) 이어 가지 않습니다.
    if (frame) frame = requestAnimationFrame(loop)
  }

  // 루프를 멈춥니다.
  function stop(): void {
    cancelAnimationFrame(frame)
    frame = 0
  }

  // 지금 조건을 다시 보고 루프를 돌릴지, 정지 화면을 그릴지 정합니다.
  // 준비가 끝났을 때처럼 조건이 바뀌면 밖에서 직접 불러도 됩니다.
  function play(): void {
    stop()
    if (active() && visible && !document.hidden) {
      options.onPlay?.()
      frame = requestAnimationFrame(loop)
    } else {
      still(performance.now())
    }
  }

  // 요소가 화면에 들어오거나 나갈 때마다 다시 정합니다.
  useIntersectionObserver(
    target,
    ([entry]) => {
      visible = entry?.isIntersecting ?? true
      options.onVisible?.(visible)
      play()
    },
    { threshold: options.threshold ?? 0 },
  )
  // 탭을 숨기거나 다시 볼 때
  useEventListener(document, 'visibilitychange', play)
  // 돌릴 조건(모션 허용 등)이 바뀔 때
  watch(active, play)
  // 컴포넌트가 사라질 때 루프를 멈춥니다(안 그러면 사라진 캔버스를 계속 그리려 함).
  onScopeDispose(stop)

  return { play, stop, isRunning: () => frame !== 0 }
}
