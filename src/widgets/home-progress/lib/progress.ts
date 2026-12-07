// 구역 하나의 세로 위치와 높이(px)
export interface StopBox {
  top: number
  height: number
}

// 진행 표시가 그릴 값
export interface StopProgress {
  // 구역마다 얼마나 지나왔는지(0~1)
  fills: number[]
  // 기준선이 들어 있는 구역의 순번. 어느 구역에도 없으면 -1
  active: number
}

// 화면의 기준선(line, 보통 화면 가운데)이 각 구역을 얼마나 지났는지 계산합니다.
// 구역의 top과 line은 같은 좌표계(화면 기준)의 값이어야 합니다.
export function readProgress(line: number, boxes: StopBox[]): StopProgress {
  // (기준선 − 구역 위) / 구역 높이를 0~1 사이로 가둡니다. 높이가 0인 구역(아직 그려지지 않음)은 0입니다.
  const fills = boxes.map(({ top, height }) => (height > 0 ? Math.min(1, Math.max(0, (line - top) / height)) : 0))
  // 기준선이 위(top) 이상, 아래(top + height) 미만인 첫 구역
  const active = boxes.findIndex(({ top, height }) => line >= top && line < top + height)
  return { fills, active }
}
