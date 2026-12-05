/**
 * 차트에 쓰는 작은 눈금 함수. d3-scale의 scaleLinear·scaleLog·scaleUtc가 하던 일 가운데 이 앱이 쓰는 것만 같은 식으로 옮겼습니다.
 * (d3-scale은 색 보간·숫자·날짜 서식 모듈까지 함께 끌어와 번들이 커집니다.)
 */
export type Scale = (value: number) => number

export interface ScaleOptions {
  /** 참이면 정의역 밖의 값을 양 끝으로 붙입니다. */
  clamp?: boolean
}

function continuous(
  [d0, d1]: readonly [number, number],
  [r0, r1]: readonly [number, number],
  transform: (value: number) => number,
  clamp: boolean,
): Scale {
  const low = Math.min(d0, d1)
  const high = Math.max(d0, d1)
  // d3와 같이 정의역이 거꾸로면 양쪽을 뒤집어 계산하고, 폭이 0이면 치역 가운데를 돌려줍니다.
  const [a, b, from, to] = d1 < d0 ? [transform(d1), transform(d0), r1, r0] : [transform(d0), transform(d1), r0, r1]
  const span = b - a
  return (value) => {
    const x = transform(clamp ? Math.min(high, Math.max(low, value)) : value)
    const t = span ? (x - a) / span : Number.isNaN(span) ? Number.NaN : 0.5
    return from * (1 - t) + to * t
  }
}

/** 정의역 → 치역 일차 변환(d3 scaleLinear와 같은 값) */
export function linearScale(
  domain: readonly [number, number],
  range: readonly [number, number],
  { clamp = false }: ScaleOptions = {},
): Scale {
  return continuous(domain, range, (value) => value, clamp)
}

/** 로그 눈금(d3 scaleLog와 같은 값). 정의역은 양수여야 합니다. */
export function logScale(domain: readonly [number, number], range: readonly [number, number], { clamp = false }: ScaleOptions = {}): Scale {
  return continuous(domain, range, Math.log, clamp)
}

const HOUR_MS = 3_600_000
/** d3 utcTicks가 고르는 간격 가운데 시간·하루 단위 */
const HOUR_STEPS = [1, 3, 6, 12, 24].map((hours) => hours * HOUR_MS)

/**
 * `startMs`~`stopMs` 사이의 UTC 정시 눈금(밀리초). d3 utcTicks처럼 `count`개에 가까운 간격(1·3·6·12·24시간)을 고르고,
 * 그 간격의 배수가 되는 UTC 시각(예: 3시간이면 00Z·03Z·06Z…)에 눈금을 둡니다. 몇 시간~하루 폭의 차트용입니다.
 */
export function utcHourTicks(startMs: number, stopMs: number, count: number): number[] {
  const target = Math.abs(stopMs - startMs) / count
  const index = HOUR_STEPS.findIndex((step) => step > target)
  const step =
    index === -1
      ? HOUR_STEPS.at(-1)!
      : index === 0
        ? HOUR_STEPS[0]!
        : target / HOUR_STEPS[index - 1]! < HOUR_STEPS[index]! / target
          ? HOUR_STEPS[index - 1]!
          : HOUR_STEPS[index]!
  const ticks: number[] = []
  for (let tick = Math.ceil(Math.min(startMs, stopMs) / step) * step; tick <= Math.max(startMs, stopMs); tick += step) ticks.push(tick)
  return ticks
}
