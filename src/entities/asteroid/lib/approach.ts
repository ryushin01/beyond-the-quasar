// 1 천문단위(AU, 지구-태양 평균 거리)를 km로
export const AU_KM = 149_597_870.7
// 지구-달 평균 거리(km). 근접 거리를 "달 거리(LD)의 몇 배"로 보여 줄 때 씁니다.
export const LUNAR_DISTANCE_KM = 384_400

// 소행성이 지구 가까이 지나가는 사건 하나
export interface CloseApproach {
  // 임시 명칭 또는 번호(예: 2026 AB)
  designation: string
  // 이름(없으면 명칭과 같음)
  name: string
  // 가장 가까워지는 시각
  date: Date
  // 그때의 거리(AU)
  distanceAu: number
  // 지구에 대한 상대 속도(km/s)
  velocityKmS: number
  // 절대 등급 H. 숫자가 작을수록 큰 천체입니다. 모르면 null
  absoluteMagnitude: number | null
}

// AU 거리를 달 거리(LD)의 배수로 바꿉니다.
export const toLunarDistances = (au: number): number => (au * AU_KM) / LUNAR_DISTANCE_KM

// 절대 등급(H)으로 지름 범위(m)를 어림합니다.
// 표면이 빛을 얼마나 반사하는지(반사율) 모르므로 밝은 표면(0.25)과 어두운 표면(0.05) 두 경우로 범위를 잡습니다.
// 공식: D(km) = 1329 / √반사율 × 10^(−H/5)
export function estimateDiameterM(h: number): { min: number; max: number } {
  // 반사율 하나에 대한 지름(m). 끝의 × 1000은 km → m
  const diameter = (albedo: number) => (1329 / Math.sqrt(albedo)) * 10 ** (-h / 5) * 1000
  // 밝을수록 같은 밝기에 작은 천체이므로 0.25 쪽이 최솟값입니다.
  return { min: diameter(0.25), max: diameter(0.05) }
}

// 지금 이후의 접근만 골라 가까운 날짜순으로 돌려줍니다. limit으로 개수를 제한할 수 있습니다.
export function upcomingApproaches(approaches: CloseApproach[], now: Date, limit = Number.POSITIVE_INFINITY): CloseApproach[] {
  return (
    approaches
      // 아직 오지 않은 것만
      .filter((item) => item.date.getTime() >= now.getTime())
      // 이른 날짜가 앞으로(filter가 새 배열을 만들므로 원본은 바뀌지 않음)
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      // 앞에서 limit개
      .slice(0, limit)
  )
}

// 이미 지난 접근 가운데 가장 최근 것 limit개를 날짜순으로 돌려줍니다.
// 스냅샷이 오래돼 앞으로의 접근이 하나도 없을 때 표를 비우지 않으려고 씁니다.
export function recentApproaches(approaches: CloseApproach[], now: Date, limit = Number.POSITIVE_INFINITY): CloseApproach[] {
  const past = approaches.filter((item) => item.date.getTime() < now.getTime()).sort((a, b) => a.date.getTime() - b.date.getTime())
  // slice(-n)은 "뒤에서 n개"입니다. limit이 무한대면 전부 돌려줍니다.
  return Number.isFinite(limit) ? past.slice(-limit) : past
}

// 스냅샷 JSON의 접근 한 줄을 앱이 쓰는 모양으로 바꿉니다. 모양이 다르면 null(그 줄만 버림).
// 외부에서 온 값이므로 unknown으로 받아 하나씩 확인합니다.
export function toCloseApproach(raw: unknown): CloseApproach | null {
  // 객체가 아니면 버립니다.
  if (typeof raw !== 'object' || raw === null) return null
  // 필드를 이름으로 꺼낼 수 있게 타입만 바꿉니다(값은 아직 믿지 않음).
  const record = raw as Record<string, unknown>
  // 날짜는 글자여야 합니다.
  const date = typeof record.date === 'string' ? new Date(record.date) : null
  // 유한한 숫자면 그대로, 아니면 null
  const number = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null)
  const distanceAu = number(record.distanceAu)
  const velocityKmS = number(record.velocityKmS)
  // 꼭 필요한 값(날짜·거리·속도·명칭) 중 하나라도 없으면 버립니다.
  if (!date || Number.isNaN(date.getTime()) || distanceAu === null || velocityKmS === null || typeof record.designation !== 'string')
    return null
  return {
    designation: record.designation,
    // 이름이 비어 있으면 명칭을 이름으로 씁니다.
    name: typeof record.name === 'string' && record.name ? record.name : record.designation,
    date,
    distanceAu,
    velocityKmS,
    // 절대 등급은 없어도 됩니다.
    absoluteMagnitude: number(record.absoluteMagnitude),
  }
}
