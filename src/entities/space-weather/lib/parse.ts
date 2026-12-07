// NOAA 우주 기상 등급의 종류입니다(각 0~5단계). G: 지자기 폭풍, S: 태양 복사 폭풍, R: 전파 두절
export type ScaleKey = 'g' | 's' | 'r'

// 어느 한 시점의 세 등급
export interface ScaleNow {
  g: number
  s: number
  r: number
}

// 하루치 예보
export interface DayForecast {
  // 날짜 YYYY-MM-DD (UTC)
  date: string
  // 예상 G 등급
  g: number | null
  // R1~R2(약한 전파 두절) 확률(%)
  rMinor: number | null
  // R3 이상(강한 전파 두절) 확률(%)
  rMajor: number | null
  // S1 이상 확률(%)
  s: number | null
}

// Kp 지수(지자기 교란 정도, 0~9) 한 점
export interface KpSample {
  time: Date
  kp: number
}

// 화면에 보여 줄 우주 기상 전체
export interface SpaceWeather {
  // 관측 시각
  observedAt: Date | null
  // 지금 등급
  now: ScaleNow
  // 지난 24시간의 최대 등급
  past: ScaleNow | null
  // 오늘부터 사흘 예보
  forecast: DayForecast[]
  // 3시간 간격 Kp 지수(오래된 것부터)
  kp: KpSample[]
}

// "무엇이 들었는지 모르는 객체"를 뜻하는 줄임 타입
type Json = Record<string, unknown>

// 배열이 아닌 진짜 객체인지
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)

// 숫자 또는 "숫자 글자"를 숫자로 바꿉니다. 그 밖(null·빈 글자·참거짓 등)은 NaN입니다.
// Number(null)이나 Number('')는 0이 되어 "조용함"으로 잘못 보이므로, 받을 형태를 먼저 가립니다.
function toNumber(value: unknown): number {
  if (typeof value === 'number') return value
  return typeof value === 'string' && value.trim() !== '' ? Number(value) : Number.NaN
}

// 0~5 정수 등급으로. 없거나 범위 밖이면 null
function level(value: unknown): number | null {
  const number = toNumber(value)
  return Number.isInteger(number) && number >= 0 && number <= 5 ? number : null
}

// 0~100 확률로. 없거나 범위 밖이면 null
function percent(value: unknown): number | null {
  const number = toNumber(value)
  return Number.isFinite(number) && number >= 0 && number <= 100 ? number : null
}

// { G: { Scale }, S: { Scale }, R: { Scale } } 모양에서 세 등급을 꺼냅니다. 하나라도 없으면 null
function scaleOf(entry: unknown): ScaleNow | null {
  if (!isObject(entry)) return null
  const pick = (key: 'G' | 'S' | 'R') => {
    const scale = entry[key]
    return isObject(scale) ? level(scale.Scale) : null
  }
  const g = pick('G')
  const s = pick('S')
  const r = pick('R')
  return g === null || s === null || r === null ? null : { g, s, r }
}

// NOAA `noaa-scales.json`을 해석합니다.
// 키 "0"은 지금, "-1"은 지난 24시간 최대, "1"~"3"은 오늘부터 사흘 예보입니다.
// 꼭 필요한 "지금 등급"이 없으면 예외를 던져, 부른 쪽이 스냅샷으로 넘어가게 합니다.
export function parseScales(raw: unknown): Pick<SpaceWeather, 'observedAt' | 'now' | 'past' | 'forecast'> {
  if (!isObject(raw)) throw new Error('우주 기상 등급 응답 형식이 다릅니다')
  const current = raw['0']
  const now = scaleOf(current)
  // scaleOf가 값을 돌려줬다면 current는 객체입니다. 타입 검사기도 알 수 있게 함께 확인합니다.
  if (!now || !isObject(current)) throw new Error('지금의 우주 기상 등급이 없습니다')
  // 날짜와 시각 글자를 ISO 형식으로 이어 붙여 시각으로 읽습니다.
  const stamp = `${String(current.DateStamp ?? '')}T${String(current.TimeStamp ?? '')}Z`
  const observed = Date.parse(stamp)
  const forecast: DayForecast[] = []
  for (const key of ['1', '2', '3']) {
    const day = raw[key]
    // 그 날 예보가 없으면 건너뜁니다.
    if (!isObject(day)) continue
    // 등급별 묶음이 없으면 빈 객체로 두어 아래에서 null이 되게 합니다.
    const r = isObject(day.R) ? day.R : {}
    const s = isObject(day.S) ? day.S : {}
    const g = isObject(day.G) ? day.G : {}
    forecast.push({
      date: String(day.DateStamp ?? ''),
      g: level(g.Scale),
      rMinor: percent(r.MinorProb),
      rMajor: percent(r.MajorProb),
      s: percent(s.Prob),
    })
  }
  return { observedAt: Number.isNaN(observed) ? null : new Date(observed), now, past: scaleOf(raw['-1']), forecast }
}

// NOAA `noaa-planetary-k-index.json`을 해석합니다.
// 형식이 두 가지라 모두 받습니다: 객체 배열(현재)과, 머리 행이 있는 "배열의 배열"(이전 형식).
export function parseKp(raw: unknown): KpSample[] {
  if (!Array.isArray(raw)) throw new Error('Kp 응답 형식이 다릅니다')
  // "2026-12-07 03:00:00" 같은 글자를 시각(밀리초)으로 바꿉니다.
  const toTime = (value: unknown): number => {
    const text = String(value ?? '')
      .trim()
      // 날짜와 시각 사이의 공백을 T로 바꿔 ISO 형식으로
      .replace(' ', 'T')
    // 시간대 표시(Z, +09:00 등)가 없으면 UTC로 봅니다.
    return Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(text) ? text : `${text}Z`)
  }
  const samples: KpSample[] = []
  for (const row of raw) {
    // 행이 배열이면 [시각, Kp], 객체면 { time_tag, Kp }에서 꺼냅니다.
    const [time, kp] = Array.isArray(row) ? [row[0], row[1]] : isObject(row) ? [row.time_tag, row.Kp] : [undefined, undefined]
    const at = toTime(time)
    const value = toNumber(kp)
    // 머리 행("time_tag", "Kp")과 깨진 행, 범위(0~9) 밖의 값은 건너뜁니다.
    if (Number.isNaN(at) || !Number.isFinite(value) || value < 0 || value > 9) continue
    samples.push({ time: new Date(at), kp: value })
  }
  // 오래된 것부터
  return samples.sort((a, b) => a.time.getTime() - b.time.getTime())
}

// Kp 지수를 지자기 폭풍 등급으로 바꿉니다(NOAA 기준: Kp 5 = G1 … Kp 9 = G5, 5 미만은 G0).
export function kpToG(kp: number): number {
  return Math.max(0, Math.min(5, Math.floor(kp) - 4))
}
