import { HOUR_MS } from './time'

// 차트에 쓰는 작은 눈금 함수 모음입니다.
// d3-scale의 scaleLinear·scaleLog·scaleUtc 가운데 이 앱이 쓰는 부분만 같은 식으로 옮겼습니다.
// (d3-scale을 통째로 쓰면 색 보간·숫자·날짜 서식 모듈까지 딸려 와 번들이 커집니다.)

// 눈금 함수의 모양: 데이터 값을 넣으면 화면 좌표가 나옵니다.
export type Scale = (value: number) => number

// 눈금 함수의 선택 옵션
export interface ScaleOptions {
  // 참이면 정의역(입력 범위) 밖의 값을 양 끝 값으로 붙입니다.
  clamp?: boolean
}

// 선형·로그 눈금이 함께 쓰는 공통 계산입니다.
// [d0, d1]은 정의역(데이터 범위), [r0, r1]은 치역(화면 범위), transform은 값에 먼저 적용할 변환(로그 등)입니다.
function continuous(
  [d0, d1]: readonly [number, number],
  [r0, r1]: readonly [number, number],
  transform: (value: number) => number,
  clamp: boolean,
): Scale {
  // clamp에 쓸 정의역의 작은 쪽과 큰 쪽
  const low = Math.min(d0, d1)
  const high = Math.max(d0, d1)
  // d3와 같이, 정의역이 거꾸로(큰 값 → 작은 값) 주어지면 양쪽을 함께 뒤집어 계산합니다.
  const [a, b, from, to] = d1 < d0 ? [transform(d1), transform(d0), r1, r0] : [transform(d0), transform(d1), r0, r1]
  // 변환한 정의역의 폭
  const span = b - a
  // 실제 눈금 함수를 만들어 돌려줍니다(클로저: 위에서 계산한 값을 기억함).
  return (value) => {
    // clamp가 켜져 있으면 값을 정의역 안으로 가둔 뒤 변환합니다.
    const x = transform(clamp ? Math.min(high, Math.max(low, value)) : value)
    // t: 값이 정의역의 어디쯤인지(0~1). 폭이 0이면 가운데(0.5), 계산할 수 없으면 NaN입니다.
    const t = span ? (x - a) / span : Number.isNaN(span) ? Number.NaN : 0.5
    // 치역의 두 끝을 t 비율로 섞습니다(선형 보간).
    return from * (1 - t) + to * t
  }
}

// 일차(선형) 눈금. d3 scaleLinear와 같은 값을 냅니다.
export function linearScale(
  domain: readonly [number, number],
  range: readonly [number, number],
  { clamp = false }: ScaleOptions = {},
): Scale {
  // 변환 없이 값을 그대로 씁니다.
  return continuous(domain, range, (value) => value, clamp)
}

// 로그 눈금. d3 scaleLog와 같은 값을 냅니다. 정의역은 양수여야 합니다(0이나 음수의 로그는 없음).
export function logScale(domain: readonly [number, number], range: readonly [number, number], { clamp = false }: ScaleOptions = {}): Scale {
  // 값에 자연로그를 먼저 씌웁니다.
  return continuous(domain, range, Math.log, clamp)
}

// 눈금 간격 후보: 1·3·6·12·24시간(d3 utcTicks가 고르는 간격 가운데 시간·하루 단위)
const HOUR_STEPS = [1, 3, 6, 12, 24].map((hours) => hours * HOUR_MS)

// startMs~stopMs 사이의 UTC 정시 눈금(밀리초)을 돌려줍니다. 몇 시간~하루 폭의 차트용입니다.
// count개에 가까운 간격을 후보에서 고르고, 그 간격의 배수가 되는 시각(3시간이면 00Z·03Z·06Z…)에 눈금을 둡니다.
export function utcHourTicks(startMs: number, stopMs: number, count: number): number[] {
  // 원하는 눈금 사이 간격
  const target = Math.abs(stopMs - startMs) / count
  // 그 간격보다 큰 첫 후보의 위치
  const index = HOUR_STEPS.findIndex((step) => step > target)
  // 간격 고르기(뒤의 !는 "이 자리에 값이 반드시 있다"고 타입 검사기에 알리는 표시입니다. 위 목록이 고정이라 안전합니다.)
  const step =
    index === -1
      ? // 모든 후보보다 크면 가장 큰 간격(24시간)
        HOUR_STEPS.at(-1)!
      : index === 0
        ? // 가장 작은 후보보다도 작으면 1시간
          HOUR_STEPS[0]!
        : // 두 후보 사이면 "비율로" 더 가까운 쪽을 고릅니다(d3와 같은 방식).
          target / HOUR_STEPS[index - 1]! < HOUR_STEPS[index]! / target
          ? HOUR_STEPS[index - 1]!
          : HOUR_STEPS[index]!
  // 눈금을 모을 배열
  const ticks: number[] = []
  // 시작 시각을 간격의 배수로 올림한 곳부터, 끝 시각까지 간격만큼 건너뛰며 담습니다.
  for (let tick = Math.ceil(Math.min(startMs, stopMs) / step) * step; tick <= Math.max(startMs, stopMs); tick += step) ticks.push(tick)
  return ticks
}
