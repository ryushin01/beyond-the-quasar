// useResizeObserver: 요소의 크기가 바뀔 때마다 알려 주는 VueUse 함수입니다(컴포넌트가 사라지면 알아서 정리).
import { useResizeObserver } from '@vueuse/core'

import { ScrollTrigger } from './gsap'

// 세로 스크롤바가 생기거나 사라지면 문서 폭은 바뀌지만 window의 resize 이벤트는 나지 않습니다.
// 그대로 두면 ScrollTrigger가 고정 구역에 박아 둔 px 폭이 낡아 가로 스크롤이 생기므로, 폭이 바뀌면 다시 계산합니다.
export function useRefreshOnDocumentWidth(): void {
  // 마지막으로 본 문서 폭
  let width = document.documentElement.clientWidth
  // <html> 요소의 크기 변화를 지켜봅니다.
  useResizeObserver(document.documentElement, () => {
    const next = document.documentElement.clientWidth
    // 높이만 바뀐 경우는 건너뜁니다(다시 계산은 비싼 작업).
    if (next === width) return
    width = next
    ScrollTrigger.refresh()
  })
}
