// 배경 셰이더에 넘길 장면 값
export interface SceneState {
  // 두 장면의 비율: 0이면 입구(빛의 고리), 1이면 사건의 지평선(블랙홀)
  mix: number
  // 블랙홀 안으로 떨어지는 정도(0~1)
  fall: number
  // 글을 읽는 구역에서 배경을 어둡게 하는 정도(0~1)
  dim: number
  // 지금 장의 순번
  active: number
}

// readScene에 넘기는 재료
export interface SceneInput {
  // 각 구역 윗변의 화면 기준 위치(px). 순서는 신호, 일정, 지평선, 귀환
  tops: readonly number[]
  // 화면 높이(px)
  viewport: number
  // 모션 허용 여부
  motion: boolean
}

// 값을 0~1 사이로 가둡니다.
const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

// 구역들의 위치(= 스크롤 위치)로 장면 값을 구합니다. 화면 연출과 분리된 순수 함수라 테스트하기 쉽습니다.
export function readScene({ tops, viewport, motion }: SceneInput): SceneState {
  // 첫 구역(신호)의 위치는 쓰지 않아 건너뛰고(빈 자리), 나머지는 값이 없으면 "아직 화면 아래"로 칩니다.
  const [, calendar = viewport, horizon = viewport, leaving = viewport] = tops
  // 읽는 기준선: 화면 세로 가운데
  const reading = viewport / 2
  // 윗변이 기준선을 지난 마지막 구역이 지금 장입니다.
  const active = tops.reduce((current, top, index) => (top <= reading ? index : current), 0)

  // 모션이 꺼져 있으면 중간값 없이 구역 단위로 딱딱 바뀝니다.
  if (!motion) return { mix: active >= 2 ? 1 : 0, fall: active >= 3 ? 1 : 0, dim: active === 1 ? 1 : 0, active }

  // 지평선 구역이 화면 아래에서 올라오는 동안 입구 → 지평선으로 서서히 섞입니다.
  const mix = clamp01(1 - (horizon - viewport * 0.1) / (viewport * 0.8))
  // 귀환 구역이 올라오는 동안 블랙홀로 떨어집니다.
  const fall = clamp01(1 - leaving / viewport)
  // 일정 구역이 올라오면 배경을 어둡게 하되, 지평선 장면이 섞이기 시작하면 다시 밝힙니다.
  const dim = clamp01(1 - calendar / viewport) * (1 - mix)
  return { mix, fall, dim, active }
}
