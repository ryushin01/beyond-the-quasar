// astronomy-engine: 해·달·행성의 위치를 계산하는 천문 라이브러리입니다.
import { Body, Equator, GeoVector, Horizon, Observer } from 'astronomy-engine'
// propagate: 궤도 요소로 어떤 시각의 위성 위치를 계산합니다. ecfToEci·geodeticToEcf·gstime: 관측지의 위치를 위성과 같은 좌표계로 바꿉니다.
import { ecfToEci, geodeticToEcf, gstime, propagate, type SatRec } from 'satellite.js'

import type { Category, Pass } from '../model/types'

// 지구 적도 반지름(km). 그림자 원기둥의 반지름으로 씁니다.
const EARTH_RADIUS_KM = 6378.137
// 해가 지평선 아래 6°보다 낮으면(시민 박명이 끝나면) 밝은 위성이 맨눈에 보일 만큼 하늘이 어둡다고 봅니다.
const DARK_SUN_ALTITUDE = -6

// 관측지 정보 가운데 여기서 필요한 부분만 적은 타입(관측지 엔티티를 직접 가져오지 않으려고 모양만 맞춤)
interface SiteLike {
  latitude: number
  longitude: number
  elevationM: number
}

// 위성이 햇빛을 받고 있는지 알려 줍니다. 위치를 계산할 수 없으면 null입니다.
// 지구 그림자를 "해 반대쪽으로 뻗은 원기둥"으로 단순화합니다(가장자리의 반그림자는 무시).
// 위성 위치(TEME)와 해 방향(J2000)은 좌표계가 조금 다르지만(약 0.3°) 그림자 판정에는 영향이 거의 없습니다.
export function isSunlit(satrec: SatRec, date: Date): boolean | null {
  const position = propagate(satrec, date)?.position
  // 계산에 실패하면 position이 없거나 false입니다.
  if (!position || typeof position === 'boolean') return null
  // 지구 중심에서 본 해의 방향 벡터
  const sun = GeoVector(Body.Sun, date, false)
  // 길이로 나눠 "길이 1짜리 방향"으로 만듭니다(정규화).
  const length = Math.hypot(sun.x, sun.y, sun.z)
  const [sx, sy, sz] = [sun.x / length, sun.y / length, sun.z / length]
  // 내적: 위성 위치를 해 방향 축에 비춘 길이. 양수면 해 쪽 반구에 있습니다.
  const along = position.x * sx + position.y * sy + position.z * sz
  // 해 쪽 반구에 있으면 늘 햇빛을 받습니다.
  if (along > 0) return true
  // 해 반대쪽이면 축에서 떨어진 거리를 봅니다. 지구 반지름보다 멀면 그림자 밖입니다.
  const perpendicular = Math.hypot(position.x - along * sx, position.y - along * sy, position.z - along * sz)
  return perpendicular > EARTH_RADIUS_KM
}

// 관측지에서 본 해의 고도(도). 음수면 지평선 아래입니다.
export function sunAltitude(site: SiteLike, date: Date): number {
  const observer = new Observer(site.latitude, site.longitude, site.elevationM)
  // 해의 적도 좌표(적경·적위)를 구한 뒤
  const equator = Equator(Body.Sun, date, observer, true, true)
  // 관측지의 지평 좌표로 바꿉니다('normal'은 대기 굴절 보정 포함).
  return Horizon(date, observer, equator.ra, equator.dec, 'normal').altitude
}

// 맨눈으로 "보일 수 있는" 통과인지 알려 줍니다.
// 가장 높이 뜬 순간에 ① 관측지는 어둡고 ② 위성은 햇빛을 받아야 합니다.
// 밝기(등급)는 위성의 크기·자세에 따라 크게 달라 따지지 않습니다.
export function isVisiblePass(satrec: SatRec, pass: Pass, site: SiteLike): boolean {
  return sunAltitude(site, pass.maxAt) < DARK_SUN_ALTITUDE && isSunlit(satrec, pass.maxAt) === true
}

// ── 위성 밝기(겉보기 등급) 어림 ──────────────────────────────────────────
// 등급은 숫자가 작을수록 밝습니다(시리우스 -1.5, 북극성 2.0, 어두운 시골 하늘에서 맨눈의 한계가 6쯤).
// 위성의 밝기는 크기·표면·자세에 따라 크게 달라지므로 여기서 구하는 값은 모두 어림입니다(화면에도 '약'으로 표시).

// 맨눈으로 볼 수 있는 한계 등급. 이보다 어두우면 쌍안경이 필요합니다.
export const NAKED_EYE_LIMIT = 6

// 기준 등급을 어디서 얻었는지: known 공개 관측 보고의 값, rcs 레이더 단면적으로 어림, typical 분류별 대푯값(가장 거친 어림)
export type MagnitudeSource = 'known' | 'rcs' | 'typical'

// 기준 등급(standard magnitude): 1,000 km 떨어진 곳에서 절반만 햇빛을 받은 모습(위상각 90°)으로 볼 때의 등급입니다.
// 밝기가 잘 알려진 위성은 공개 관측 보고에 맞춰 적어 둡니다(국제우주정거장, 허블 우주망원경, 톈궁 우주정거장).
const KNOWN_STANDARD_MAGNITUDE = new Map<number, number>([
  [25544, -1.8],
  [20580, 2.2],
  [48274, 0],
])
// 자료가 없을 때 쓰는 분류별 대푯값. 통신은 큰 정지궤도 위성, 항법은 중궤도 위성의 평소 밝기에서 거꾸로 어림한 값입니다.
const TYPICAL_STANDARD_MAGNITUDE: Record<Category, number> = {
  military: 5,
  navigation: 6,
  'earth-observation': 5.5,
  weather: 5.5,
  communications: 4.5,
  science: 5.5,
  crewed: 1,
}
// 해의 겉보기 등급, 위성 표면이 빛을 되비추는 비율(반사율)의 대푯값
const SUN_MAGNITUDE = -26.74
const ALBEDO = 0.175

// 위상각(해-위성-관측자 사이의 각, 라디안)에 따라 얼마나 밝게 보이는지. 고루 흩어 비추는 공(확산 구)으로 가정합니다.
// 0이면 정면으로 햇빛을 받은 모습(가장 밝음, π), π/2면 반달 모양(1), π면 뒤에서 비춰 보이지 않음(0)
const phaseFactor = (phase: number): number => Math.sin(phase) + (Math.PI - phase) * Math.cos(phase)

// 위성의 기준 등급과 그 출처를 돌려줍니다. 알려진 값 → 레이더 단면적으로 어림 → 분류별 대푯값 순서로 찾습니다.
export function standardMagnitude(satellite: { noradId: number; rcsM2: number | null; category: Category }): {
  value: number
  source: MagnitudeSource
} {
  const known = KNOWN_STANDARD_MAGNITUDE.get(satellite.noradId)
  if (known !== undefined) return { value: known, source: 'known' }
  if (satellite.rcsM2 && satellite.rcsM2 > 0) {
    // 레이더 단면적(m²)을 햇빛을 받는 넓이로 보고, 1,000 km(= 10⁶ m) 거리·위상각 90°에서 되비추는 빛의 양을 해와 견줍니다.
    // 2 / (3π²): 확산 구가 위상각 90°에서 관측자 쪽으로 되비추는 비율
    const flux = (satellite.rcsM2 * ALBEDO * 2) / (3 * Math.PI ** 2) / 1e12
    return { value: SUN_MAGNITUDE - 2.5 * Math.log10(flux), source: 'rcs' }
  }
  return { value: TYPICAL_STANDARD_MAGNITUDE[satellite.category], source: 'typical' }
}

// 기준 등급을 실제 거리와 위상각에서의 겉보기 등급으로 바꿉니다.
// 거리가 10배 멀어지면 5등급 어두워지고(빛은 거리의 제곱에 반비례), 위상각이 커질수록(해를 등지고 볼수록) 어두워집니다.
export function apparentMagnitude(standard: number, rangeKm: number, phaseDeg: number): number {
  // 뒤에서 비추는 경우(위상각 180° 근처)에 log(0)이 되지 않게 아주 작은 값으로 막습니다.
  const factor = Math.max(phaseFactor((phaseDeg * Math.PI) / 180), 1e-3)
  return standard + 5 * Math.log10(rangeKm / 1000) - 2.5 * Math.log10(factor)
}

// 어떤 시각에 관측지에서 본 위성까지의 거리(km)와 위상각(도). 위치를 계산할 수 없으면 null입니다.
export function viewGeometry(satrec: SatRec, date: Date, site: SiteLike): { rangeKm: number; phaseDeg: number } | null {
  const position = propagate(satrec, date)?.position
  if (!position || typeof position === 'boolean') return null
  // 관측지의 위치를 위성과 같은 좌표계(지구 중심 관성 좌표, km)로 바꿉니다.
  const radians = Math.PI / 180
  const ground = ecfToEci(
    geodeticToEcf({ latitude: site.latitude * radians, longitude: site.longitude * radians, height: site.elevationM / 1000 }),
    gstime(date),
  )
  // 위성에서 관측자를 향한 벡터와 그 길이(= 거리)
  const [vx, vy, vz] = [ground.x - position.x, ground.y - position.y, ground.z - position.z]
  const rangeKm = Math.hypot(vx, vy, vz)
  // 궤도 요소가 깨져 있으면 위치가 NaN으로 나옵니다.
  if (!Number.isFinite(rangeKm)) return null
  // 위성에서 해를 향한 방향. 해는 아주 멀어 지구 중심에서 본 방향과 같다고 봅니다.
  const sun = GeoVector(Body.Sun, date, false)
  const sunLength = Math.hypot(sun.x, sun.y, sun.z)
  // 두 방향 사이의 각(내적 = 길이의 곱 × cos). 계산 오차로 -1~1을 벗어나지 않게 자릅니다.
  const cosine = (vx * sun.x + vy * sun.y + vz * sun.z) / (rangeKm * sunLength)
  return { rangeKm, phaseDeg: (Math.acos(Math.min(1, Math.max(-1, cosine))) * 180) / Math.PI }
}

// 통과 한 번의 밝기(가장 높이 뜬 순간)
export interface PassBrightness {
  // 겉보기 등급(어림)
  magnitude: number
  // 기준 등급의 출처
  source: MagnitudeSource
  // 맨눈으로 볼 수 있는 밝기인지
  nakedEye: boolean
}

// 통과가 가장 높이 뜬 순간의 밝기를 어림합니다. 그때 하늘이 밝거나 위성이 지구 그림자 안이면 보이지 않으므로 null입니다.
export function passBrightness(
  satellite: { noradId: number; rcsM2: number | null; category: Category },
  satrec: SatRec,
  pass: Pass,
  site: SiteLike,
): PassBrightness | null {
  if (!isVisiblePass(satrec, pass, site)) return null
  const view = viewGeometry(satrec, pass.maxAt, site)
  if (!view) return null
  const { value, source } = standardMagnitude(satellite)
  const magnitude = apparentMagnitude(value, view.rangeKm, view.phaseDeg)
  return { magnitude, source, nakedEye: magnitude <= NAKED_EYE_LIMIT }
}
