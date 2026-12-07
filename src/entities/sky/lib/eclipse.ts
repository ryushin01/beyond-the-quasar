import {
  Body,
  // 천체의 적도 좌표(적경·적위·거리)
  Equator,
  // 벡터 → 적도 좌표
  EquatorFromVector,
  // 지구 중심에서 본 천체 방향 벡터
  GeoVector,
  // 적도 좌표 → 지평 좌표
  Horizon,
  // 다음 일식(지구 전체 기준)
  SearchGlobalSolarEclipse,
  // 다음 일식(관측지 기준)
  SearchLocalSolarEclipse,
  // 다음 월식
  SearchLunarEclipse,
  type Observer,
} from 'astronomy-engine'

import { DAY_MS, HOUR_MS, MINUTE_MS } from '@/shared/lib'

import { toObserver, type SiteLike } from './sky'

// 식의 종류: 월식 / 일식
export type EclipseId = 'lunarEclipse' | 'solarEclipse'
// 관측지에서 보이는 정도: 내내 보임 / 일부만 보임 / 안 보임
export type EclipseVisibility = 'visible' | 'partlyVisible' | 'notVisible'

// 관측지 기준의 식 한 번
export interface EclipseWindow {
  id: EclipseId
  // 세부 종류(total, partial 등). i18n 키 `event.kinds.<kind>`로 번역합니다.
  kind: string
  // 시작·절정·끝 시각
  start: Date
  peak: Date
  end: Date
  // 가려지는 면적 비율(0~1). 반영월식처럼 해당하지 않으면 null
  obscuration: number | null
  visibility: EclipseVisibility
  // 절정 때 해(일식) 또는 달(월식)의 고도(도)
  peakAltitude: number
}

// 보이는지 판단할 때 고도를 재는 간격: 10분
const SAMPLE_MS = 10 * MINUTE_MS
// 1 천문단위(km)
const AU_KM = 149_597_870.7
// 해·달·지구의 반지름(km)
const SUN_RADIUS_KM = 696_000
const MOON_RADIUS_KM = 1_737.4
const EARTH_RADIUS_KM = 6_378.14
// 대기 때문에 지구 그림자가 기하학적 크기보다 2%쯤 커 보입니다.
const SHADOW_ENLARGEMENT = 1.02
// 라디안 → 도로 바꿀 때 곱하는 값
const DEG = 180 / Math.PI

// 허용하는 식 종류. 주소(URL)에서 온 값을 걸러 낼 때 씁니다.
const ECLIPSE_IDS: readonly EclipseId[] = ['lunarEclipse', 'solarEclipse']
export const isEclipseId = (value: unknown): value is EclipseId =>
  typeof value === 'string' && (ECLIPSE_IDS as readonly string[]).includes(value)

// 관측지에서 본 천체의 고도(도)
function altitudeOf(body: Body, date: Date, observer: Observer): number {
  const equator = Equator(body, date, observer, true, true)
  return Horizon(date, observer, equator.ra, equator.dec, 'normal').altitude
}

// 시작~끝 사이에 천체가 지평선 위에 있었는지를 10분 간격으로 세어 "보임 정도"를 정합니다.
function visibilityOver(body: Body, start: Date, end: Date, observer: Observer): EclipseVisibility {
  // 지평선 위였던 횟수와 전체 횟수
  let above = 0
  let samples = 0
  for (let time = start.getTime(); time <= end.getTime(); time += SAMPLE_MS) {
    samples += 1
    if (altitudeOf(body, new Date(time), observer) > 0) above += 1
  }
  // 한 번도 안 떴으면 안 보임, 내내 떠 있었으면 보임, 그 사이면 일부만 보임
  if (above === 0) return 'notVisible'
  return above === samples ? 'visible' : 'partlyVisible'
}

// hint(이벤트 절정 시각) 근처의 월식을 구합니다. 하루 안에 없으면 null입니다.
function lunarWindow(hint: Date, site: SiteLike): EclipseWindow | null {
  // 하루 전부터 찾아야 hint 직전에 절정인 월식도 잡힙니다.
  const info = SearchLunarEclipse(new Date(hint.getTime() - DAY_MS))
  const peak = info.peak.date
  if (Math.abs(peak.getTime() - hint.getTime()) > DAY_MS) return null
  // sd_penum: 반그림자 식의 절반 길이(분). 절정 앞뒤로 이만큼이 식 전체입니다.
  const half = info.sd_penum * MINUTE_MS
  const start = new Date(peak.getTime() - half)
  const end = new Date(peak.getTime() + half)
  const observer = toObserver(site)
  return {
    id: 'lunarEclipse',
    kind: info.kind,
    start,
    peak,
    end,
    // 반영월식(penumbral)은 본그림자에 가려지지 않으므로 비율이 없습니다.
    obscuration: info.kind === 'penumbral' ? null : info.obscuration,
    // 월식은 달이 떠 있어야 보입니다.
    visibility: visibilityOver(Body.Moon, start, end, observer),
    peakAltitude: altitudeOf(Body.Moon, peak, observer),
  }
}

// hint 근처의 일식을 구합니다. 하루 안에 없으면 null입니다.
function solarWindow(hint: Date, site: SiteLike): EclipseWindow | null {
  const from = new Date(hint.getTime() - DAY_MS)
  // 지구 어딘가에서 보이는 다음 일식
  const global = SearchGlobalSolarEclipse(from)
  if (Math.abs(global.peak.date.getTime() - hint.getTime()) > DAY_MS) return null
  const observer = toObserver(site)
  // 이 관측지에서 보이는 다음 일식
  const local = SearchLocalSolarEclipse(from, observer)
  // 둘의 날짜가 다르면, 이번 일식은 이 관측지에서 보이지 않는 것입니다.
  if (Math.abs(local.peak.time.date.getTime() - global.peak.date.getTime()) > DAY_MS) {
    const peak = global.peak.date
    return {
      id: 'solarEclipse',
      kind: global.kind,
      // 보이지 않으므로 시작·끝은 절정 앞뒤 3시간으로 어림합니다.
      start: new Date(peak.getTime() - 3 * HOUR_MS),
      peak,
      end: new Date(peak.getTime() + 3 * HOUR_MS),
      obscuration: null,
      visibility: 'notVisible',
      peakAltitude: altitudeOf(Body.Sun, peak, observer),
    }
  }
  // 시작·절정·끝 세 순간에 해가 떠 있었는지로 보임 정도를 정합니다.
  const altitudes = [local.partial_begin.altitude, local.peak.altitude, local.partial_end.altitude]
  const above = altitudes.filter((altitude) => altitude > 0).length
  return {
    id: 'solarEclipse',
    kind: local.kind,
    start: local.partial_begin.time.date,
    peak: local.peak.time.date,
    end: local.partial_end.time.date,
    obscuration: local.obscuration,
    visibility: above === 0 ? 'notVisible' : above === altitudes.length ? 'visible' : 'partlyVisible',
    peakAltitude: local.peak.altitude,
  }
}

// 이벤트 절정 시각(hint) 근처의 일식·월식을 관측지 기준으로 구합니다. 근처에 없으면 null입니다.
export function eclipseWindow(id: EclipseId, hint: Date, site: SiteLike): EclipseWindow | null {
  return id === 'lunarEclipse' ? lunarWindow(hint, site) : solarWindow(hint, site)
}

// 접안렌즈(망원경) 시야에 그릴 원판 하나
export interface EyepieceDisk {
  // 시야 중심에서 떨어진 정도(도). x는 동쪽이 왼쪽, y는 북쪽이 위
  x: number
  y: number
  // 겉보기 반지름(도)
  radius: number
}

// 접안렌즈 시야 전체
export interface EyepieceScene {
  // 망원경이 따라가는 천체: 일식은 해, 월식은 달
  tracked: EyepieceDisk
  // 일식에서 해를 가리는 달
  occluder: EyepieceDisk | null
  // 월식에서 달에 드리우는 지구의 본그림자와 반그림자
  umbra: EyepieceDisk | null
  penumbra: EyepieceDisk | null
  // 따라가는 천체의 고도(도)
  altitude: number
}

// 어떤 천체(ra, dec)가 시야 중심(centerRa, centerDec)에서 얼마나 떨어져 있는지(도)를 구합니다.
function offsetOf(ra: number, dec: number, centerRa: number, centerDec: number): { x: number; y: number } {
  // 적경 차이를 도로(1시간 = 15°)
  let deltaRa = (ra - centerRa) * 15
  // 0시/24시 경계를 넘는 경우를 −180~180으로 맞춥니다.
  if (deltaRa > 180) deltaRa -= 360
  if (deltaRa < -180) deltaRa += 360
  // 적경 간격은 극에 가까울수록 좁아지므로 cos(적위)를 곱합니다. 하늘을 올려다보므로 동쪽(적경이 큰 쪽)이 왼쪽입니다.
  return { x: -deltaRa * Math.cos(centerDec / DEG), y: dec - centerDec }
}

// 접안렌즈 시야에 놓일 원판들을 계산합니다. 각도가 작아 평면으로 근사해도 됩니다.
export function eyepieceScene(id: EclipseId, date: Date, site: SiteLike): EyepieceScene {
  const observer = toObserver(site)
  if (id === 'solarEclipse') {
    // 일식: 관측지에서 본 해와 달
    const sun = Equator(Body.Sun, date, observer, true, true)
    const moon = Equator(Body.Moon, date, observer, true, true)
    const moonOffset = offsetOf(moon.ra, moon.dec, sun.ra, sun.dec)
    return {
      // 겉보기 반지름 = atan(실제 반지름 / 거리)
      tracked: { x: 0, y: 0, radius: Math.atan(SUN_RADIUS_KM / (sun.dist * AU_KM)) * DEG },
      occluder: { ...moonOffset, radius: Math.atan(MOON_RADIUS_KM / (moon.dist * AU_KM)) * DEG },
      umbra: null,
      penumbra: null,
      altitude: Horizon(date, observer, sun.ra, sun.dec, 'normal').altitude,
    }
  }
  // 월식: 지구 그림자는 "지구 중심" 기준입니다.
  // Observer(0, 0, 0)은 적도 위의 한 지점이라 달에서 1°가량 시차가 생기므로, 지구 중심 벡터를 씁니다.
  const sun = EquatorFromVector(GeoVector(Body.Sun, date, false))
  const moon = EquatorFromVector(GeoVector(Body.Moon, date, false))
  // 그림자는 해의 정반대 방향에 있습니다(적경 +12시, 적위는 부호 반대).
  const shadowRa = (sun.ra + 12) % 24
  const moonKm = moon.dist * AU_KM
  const sunKm = sun.dist * AU_KM
  // 시차: 그 거리에서 지구 반지름이 차지하는 각도
  const moonParallax = Math.asin(EARTH_RADIUS_KM / moonKm) * DEG
  const sunParallax = Math.asin(EARTH_RADIUS_KM / sunKm) * DEG
  const sunRadius = Math.atan(SUN_RADIUS_KM / sunKm) * DEG
  const shadow = offsetOf(shadowRa, -sun.dec, moon.ra, moon.dec)
  // 고도는 관측지에서 본 달로 구합니다.
  const local = Equator(Body.Moon, date, observer, true, true)
  return {
    tracked: { x: 0, y: 0, radius: Math.atan(MOON_RADIUS_KM / moonKm) * DEG },
    occluder: null,
    // 본그림자·반그림자의 겉보기 반지름 공식(천문학 교과서의 식)
    umbra: { ...shadow, radius: SHADOW_ENLARGEMENT * (moonParallax + sunParallax - sunRadius) },
    penumbra: { ...shadow, radius: SHADOW_ENLARGEMENT * (moonParallax + sunParallax + sunRadius) },
    altitude: Horizon(date, observer, local.ra, local.dec, 'normal').altitude,
  }
}
