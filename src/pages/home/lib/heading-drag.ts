import type { Ref } from 'vue'

// createHeadingDrag에 넘기는 재료
export interface HeadingDragOptions {
  // 끌기를 받을 요소. useTemplateRef 결과(읽기 전용, 아직 없으면 null)를 그대로 넘길 수 있습니다.
  target: Readonly<Ref<HTMLElement | null | undefined>>
  // 바라보는 방위(도). 끄는 동안 이 값을 바꿉니다.
  heading: Ref<number>
  // 가로로 1px 끌 때 몇 도를 돌릴지(화면 크기에 따라 달라져 함수로 받음)
  degreesPerPixel: () => number
  // 방위가 바뀐 뒤 부를 함수(다시 그리기)
  onTurn: () => void
}

// 하늘을 가로로 끌어 바라보는 방위를 돌리는 도구입니다. 포인터 이벤트 핸들러 셋을 돌려줍니다.
// 여러 손가락이 닿아도 처음 누른 포인터 하나만 따라갑니다.
export function createHeadingDrag({ target, heading, degreesPerPixel, onTurn }: HeadingDragOptions) {
  // 끌기 상태: 누른 포인터의 번호, 누른 x 좌표, 그때의 방위. 끌지 않을 때는 null
  let drag: { pointerId: number; x: number; heading: number } | null = null

  return {
    // 누를 때
    onPointerDown(event: PointerEvent): void {
      // 마우스는 왼쪽 버튼만(터치·펜은 button이 0)
      if (event.button !== 0) return
      drag = { pointerId: event.pointerId, x: event.clientX, heading: heading.value }
      // 포인터 캡처: 끄는 중에 포인터가 요소 밖으로 나가도 이벤트를 계속 받습니다.
      // ?.()는 이 함수가 없는 환경(jsdom 31.3 이전 등) 대비입니다. jsdom 31.3부터는 표준대로 문서 밖 요소에서 오류를 던지므로 테스트는 문서에 붙여 마운트합니다.
      target.value?.setPointerCapture?.(event.pointerId)
    },
    // 움직일 때
    onPointerMove(event: PointerEvent): void {
      // 끄는 중이 아니거나 다른 포인터면 무시합니다.
      if (!drag || event.pointerId !== drag.pointerId) return
      // 오른쪽으로 끌면 하늘이 따라오도록(= 바라보는 방위는 줄어들도록) 뺍니다.
      heading.value = drag.heading - (event.clientX - drag.x) * degreesPerPixel()
      onTurn()
    },
    // 뗄 때·취소될 때
    onPointerEnd(event: PointerEvent): void {
      if (drag?.pointerId === event.pointerId) drag = null
    },
  }
}
