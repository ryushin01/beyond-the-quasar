// astronomy-engine: 해·달·행성의 위치를 계산하는 천문 라이브러리입니다.
import { Body, Equator, GeoVector, Horizon, Observer } from 'astronomy-engine'
// propagate: 궤도 요소로 어떤 시각의 위성 위치를 계산합니다.
import { propagate, type SatRec } from 'satellite.js'

import type { Pass } from '../model/types'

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
