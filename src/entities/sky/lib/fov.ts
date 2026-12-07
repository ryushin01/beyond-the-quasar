// 화각(FOV, Field of View) 계산입니다. 망원경의 초점거리와 카메라 센서 크기로 "하늘의 얼마만큼이 사진에 담기는지" 구합니다.
// 화면 없이 숫자만 다루는 순수 함수라, 컴포넌트와 따로 단위 테스트합니다.

// 센서 규격 하나: 이름표(id)와 가로·세로 크기(mm)
export interface SensorFormat {
  id: string
  widthMm: number
  heightMm: number
}

// 자주 쓰는 센서 규격입니다. as const로 값을 고정해, id가 아무 글자가 아니라 정해진 이름들로 좁혀집니다.
export const SENSOR_FORMATS = [
  // 풀프레임(35mm 필름과 같은 크기)
  { id: 'full', widthMm: 36, heightMm: 24 },
  // APS-C(보급형 DSLR·미러리스)
  { id: 'apsc', widthMm: 23.5, heightMm: 15.6 },
  // 포서즈(마이크로 포서즈 카메라, 천체용 ASI1600 등)
  { id: 'fourThirds', widthMm: 17.3, heightMm: 13 },
  // 1인치(소형 천체 카메라)
  { id: 'oneInch', widthMm: 13.2, heightMm: 8.8 },
] as const satisfies readonly SensorFormat[]

// 규격 이름의 타입: 'full' | 'apsc' | 'fourThirds' | 'oneInch'
export type SensorFormatId = (typeof SENSOR_FORMATS)[number]['id']

// 입력값의 허용 범위(mm). 주소·저장소·입력칸에서 온 값을 이 범위로 맞춥니다.
export const FOCAL_RANGE = { min: 10, max: 20_000 } as const
export const SENSOR_RANGE = { min: 1, max: 100 } as const

// 화각: 가로·세로·대각선 각도(도)
export interface FieldOfView {
  width: number
  height: number
  diagonal: number
}

const RAD_TO_DEG = 180 / Math.PI

// 한 변의 화각(도). 센서의 절반과 초점거리가 이루는 직각삼각형에서 각을 구해 두 배 합니다: 2·atan(센서 / (2·초점거리))
// 초점거리가 길수록(망원일수록) 각이 작아져 하늘의 좁은 부분이 크게 찍힙니다.
const angleOf = (sizeMm: number, focalMm: number): number => 2 * Math.atan(sizeMm / (2 * focalMm)) * RAD_TO_DEG

// 초점거리와 센서 크기로 화각을 구합니다. 값이 0 이하이거나 숫자가 아니면 null(계산할 수 없음)
export function fieldOfView(focalMm: number, widthMm: number, heightMm: number): FieldOfView | null {
  if (![focalMm, widthMm, heightMm].every((value) => Number.isFinite(value) && value > 0)) return null
  return {
    width: angleOf(widthMm, focalMm),
    height: angleOf(heightMm, focalMm),
    // 대각선 길이는 피타고라스 정리로
    diagonal: angleOf(Math.hypot(widthMm, heightMm), focalMm),
  }
}

// 대상이 화면에 어떻게 담기는지의 판정
// point: 점으로 보이는 천체(퀘이사) / small: 너무 작게 찍힘 / good: 알맞음 / tight: 꽉 참 / overflow: 화면을 넘침
export type FramingVerdict = 'point' | 'small' | 'good' | 'tight' | 'overflow'

export interface Framing {
  // 대상이 화면에서 차지하는 비율(0~1 이상). 가로·세로 가운데 더 꽉 차는 쪽 기준
  fill: number
  verdict: FramingVerdict
}

// 판정 기준: 10%보다 작으면 작게, 80%를 넘으면 꽉 참, 100%를 넘으면 넘침
const SMALL_BELOW = 0.1
const TIGHT_ABOVE = 0.8

// 대상의 겉보기 크기(각분: 1도의 60분의 1)와 화각으로 "얼마나 차는지"를 구합니다.
// 대상의 긴 축은 화면의 가로에 맞춰 놓는다고 가정합니다(실제 방향인 위치각은 반영하지 않음).
export function framing(sizeArcmin: readonly [number, number] | undefined, fov: FieldOfView): Framing {
  // 크기가 없는 대상(별처럼 점으로 보임)
  if (!sizeArcmin) return { fill: 0, verdict: 'point' }
  const [major, minor] = sizeArcmin
  // 각분을 도로 바꿔(÷60) 가로·세로 각각 얼마나 차는지 보고, 더 큰 쪽을 씁니다.
  const fill = Math.max(major / 60 / fov.width, minor / 60 / fov.height)
  const verdict: FramingVerdict = fill > 1 ? 'overflow' : fill > TIGHT_ABOVE ? 'tight' : fill < SMALL_BELOW ? 'small' : 'good'
  return { fill, verdict }
}

// 각도를 읽기 좋은 글자로: 1도 이상이면 "2.06°", 그보다 작으면 각분으로 "41.2′"
export function formatAngle(deg: number): string {
  return deg >= 1 ? `${deg.toFixed(2)}°` : `${(deg * 60).toFixed(1)}′`
}

// 숫자를 범위 안으로 맞춥니다. 비어 있거나 숫자가 아니면 기본값
export function clampTo(value: unknown, range: { min: number; max: number }, fallback: number): number {
  // 빈 입력칸(null·빈 글자)은 Number()가 0으로 바꾸므로 따로 기본값으로 돌립니다.
  if (value === null || value === '') return fallback
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(number) ? Math.min(range.max, Math.max(range.min, number)) : fallback
}
