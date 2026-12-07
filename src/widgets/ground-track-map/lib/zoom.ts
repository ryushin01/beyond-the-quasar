// select: 요소를 d3 방식으로 다루기 위해 감쌉니다.
import { select } from 'd3-selection'
// d3-zoom: 휠·끌기·두 손가락 벌리기를 "확대 배율 + 이동"으로 바꿔 주는 라이브러리입니다.
import { zoom as d3Zoom, zoomIdentity, type D3ZoomEvent, type ZoomTransform } from 'd3-zoom'

// 이 조작을 지도가 받아야 하는지 정합니다. 지도가 페이지 스크롤을 가로채지 않게 하려는 규칙입니다.
// - 휠: 넓은 화면에서만 확대(좁은 화면에서는 페이지를 스크롤)
// - 터치: 두 손가락일 때만(한 손가락은 페이지 스크롤)
// - 마우스: 왼쪽 버튼만(button이 0)
export function acceptsMapGesture(event: Event, isWide: () => boolean): boolean {
  if (event.type === 'wheel') return isWide()
  // TouchEvent가 없는 브라우저(데스크톱 Safari 등)도 있어 먼저 있는지 확인합니다.
  if (typeof TouchEvent !== 'undefined' && event instanceof TouchEvent) return event.touches.length >= 2
  return !(event as MouseEvent).button
}

// 지도 확대를 바깥에서 조작하는 손잡이
export interface MapZoom {
  // 지금 배율에 factor를 곱합니다(＋／－ 단추).
  zoomBy(factor: number): void
  // 처음 상태로 되돌립니다.
  reset(): void
}

// 캔버스에 확대·끌기를 붙입니다. 바뀔 때마다 onZoom을 부르고, 사용자가 직접 움직였는지(fromUser)도 알려 줍니다.
export function attachMapZoom(canvas: HTMLCanvasElement, onZoom: (transform: ZoomTransform, fromUser: boolean) => void): MapZoom {
  const behavior = d3Zoom<HTMLCanvasElement, unknown>()
    // 1배~8배 사이로만
    .scaleExtent([1, 8])
    // 받을 조작만 걸러 냅니다.
    .filter((event: Event) => acceptsMapGesture(event, () => window.matchMedia('(min-width: 1100px)').matches))
    // sourceEvent가 있으면 사람이 한 조작, 없으면 코드(zoomBy·reset)로 바꾼 것입니다.
    .on('zoom', (event: D3ZoomEvent<HTMLCanvasElement, unknown>) => onZoom(event.transform, Boolean(event.sourceEvent)))
  // touch-action: pan-y → 한 손가락 세로 끌기는 브라우저의 페이지 스크롤에 맡깁니다.
  // dblclick.zoom을 null로 → 더블 클릭 확대를 끕니다(위성을 고르는 클릭과 겹침).
  select(canvas).call(behavior).style('touch-action', 'pan-y').on('dblclick.zoom', null)
  return {
    zoomBy: (factor) => select(canvas).call(behavior.scaleBy, factor),
    reset: () => select(canvas).call(behavior.transform, zoomIdentity),
  }
}
