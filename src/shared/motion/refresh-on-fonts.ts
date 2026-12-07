// useDebounceFn: 잇달아 불려도 마지막 한 번만 실행하게 해 주는 함수. useEventListener: 이벤트를 걸고 알아서 풀어 주는 함수.
import { useDebounceFn, useEventListener } from '@vueuse/core'

import { ScrollTrigger } from './gsap'

// 웹 글꼴은 첫 화면을 그린 뒤에 따로 받습니다(main.ts). 글꼴이 바뀌면 글자 크기가 달라져 구역 높이도 달라집니다.
// 그 전에 계산해 둔 ScrollTrigger의 고정(pin) 구간과 등장 시점이 낡지 않도록, 글꼴 묶음을 다 받을 때마다 다시 계산합니다.
export function useRefreshOnFontsLoaded(): void {
  // 문서가 없거나(Node) 글꼴 API가 없는 환경에서는 할 일이 없습니다.
  if (typeof document === 'undefined' || !('fonts' in document)) return
  // 글꼴 파일 여러 개가 잇달아 끝나므로 150ms 동안 모아 한 번만 계산합니다.
  const refresh = useDebounceFn(() => ScrollTrigger.refresh(), 150)
  // loadingdone: 글꼴 묶음을 다 받았을 때 나는 이벤트
  useEventListener(document.fonts, 'loadingdone', refresh)
}
