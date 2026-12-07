// astronomy-engine: 해·달·행성의 위치와 뜨고 지는 시각을 계산하는 천문 라이브러리입니다.
import { Body, Equator, Horizon, Illumination, MoonPhase, Observer, SearchAltitude, SearchRiseSet, SiderealTime } from 'astronomy-engine'

import { MINUTE_MS } from '@/shared/lib'

// 맨눈으로 보이는 행성 다섯
export const PLANETS = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'] as const
// 이 앱이 위치를 계산하는 천체 이름: 해, 달, 행성 다섯
export type SkyBodyName = 'Sun' | 'Moon' | (typeof PLANETS)[number]

// 관측지 정보 가운데 계산에 필요한 부분만 적은 타입
export interface SiteLike {
  latitude: number
  longitude: number
  elevationM: number
}

// 지평 좌표: 관측지에서 올려다본 방향
export interface HorizontalPosition {
  // 고도(도, 지평선 0 → 천정 90)
  altitude: number
  // 방위각(도, 북 0 → 동 90)
  azimuth: number
}

// 관측지 정보를 astronomy-engine의 Observer로 바꿉니다.
export const toObserver = (site: SiteLike): Observer => new Observer(site.latitude, site.longitude, site.elevationM)

// 적도 좌표(적경: 시, 적위: 도)를 관측지의 지평 좌표로 바꿉니다.
export function equatorialToHorizontal(ra: number, dec: number, date: Date, site: SiteLike): HorizontalPosition {
  // 'normal': 대기 굴절(지평선 근처에서 천체가 떠 보이는 효과)을 보정합니다.
  const horizon = Horizon(date, toObserver(site), ra, dec, 'normal')
  return { altitude: horizon.altitude, azimuth: horizon.azimuth }
}

// 해·달·행성이 지금 하늘 어디에 있는지 구합니다.
export function bodyPosition(body: SkyBodyName, date: Date, site: SiteLike): HorizontalPosition {
  const observer = toObserver(site)
  // 먼저 그 천체의 적도 좌표를 구한 뒤
  const equator = Equator(Body[body], date, observer, true, true)
  // 지평 좌표로 바꿉니다.
  return equatorialToHorizontal(equator.ra, equator.dec, date, site)
}

// 지방 항성시(시): "지금 이 경도의 머리 위에 적경 몇 시의 하늘이 와 있는지"입니다.
// 별 수백 개를 한꺼번에 그릴 때 별마다 라이브러리를 부르지 않으려고 씁니다.
export function localSiderealHours(date: Date, longitude: number): number {
  // 그리니치 항성시에 경도(15°가 1시간)를 더하고 0~24 사이로 맞춥니다. ((x % 24) + 24) % 24는 음수도 양수로 돌려놓는 관용구입니다.
  return (((SiderealTime(date) + longitude / 15) % 24) + 24) % 24
}

// 태양 직하점(해가 머리 꼭대기에 있는 지표 위치)의 위도·경도. 지도에 낮밤 경계를 그릴 때 씁니다.
export function subsolarPoint(date: Date): { latitude: number; longitude: number } {
  const equator = Equator(Body.Sun, date, new Observer(0, 0, 0), true, false)
  // 해의 적경에서 그리니치 항성시를 빼면 경도가 됩니다. −180~180 사이로 맞춥니다.
  const longitude = (((((equator.ra - SiderealTime(date)) * 15 + 180) % 360) + 360) % 360) - 180
  // 위도는 해의 적위와 같습니다.
  return { latitude: equator.dec, longitude }
}

// 달의 위상각, 밝은 부분의 비율(0~1), 위상 이름 키를 구합니다.
export function moonInfo(date: Date): { phaseAngle: number; illumination: number; phaseKey: string } {
  // 0° 삭 → 90° 상현 → 180° 보름 → 270° 하현
  const phaseAngle = MoonPhase(date)
  const illumination = Illumination(Body.Moon, date).phase_fraction
  // 360°를 45°씩 여덟 구간으로 나눕니다. 22.5°를 더해 각 이름이 구간의 가운데에 오게 합니다.
  const index = Math.floor(((phaseAngle + 22.5) % 360) / 45)
  const keys = ['new', 'waxingCrescent', 'firstQuarter', 'waxingGibbous', 'full', 'waningGibbous', 'lastQuarter', 'waningCrescent']
  return { phaseAngle, illumination, phaseKey: keys[index]! }
}

// 오늘 밤 요약에 쓰는 시각들. 극지방처럼 그 현상이 없으면 null입니다.
export interface NightBrief {
  // 일몰
  sunset: Date | null
  // 일출
  sunrise: Date | null
  // 천문 박명 끝(완전히 어두워짐)
  duskAstronomical: Date | null
  // 천문 박명 시작(밝아지기 시작)
  dawnAstronomical: Date | null
  // 월출·월몰
  moonrise: Date | null
  moonset: Date | null
}

// date 이후 처음 오는 밤의 일몰, 천문 박명, 일출, 월출·월몰을 구합니다.
export function nightBrief(date: Date, site: SiteLike): NightBrief {
  const observer = toObserver(site)
  // 이틀 안에서 찾습니다.
  const searchDays = 2
  // 세 번째 인자: −1은 "지는 때", +1은 "뜨는 때"
  const sunset = SearchRiseSet(Body.Sun, observer, -1, date, searchDays)?.date ?? null
  // 일출과 박명은 "그 일몰 뒤"의 것을 찾습니다.
  const start = sunset ?? date
  return {
    sunset,
    sunrise: SearchRiseSet(Body.Sun, observer, +1, start, searchDays)?.date ?? null,
    // 해가 지평선 아래 18°를 지나는 때가 천문 박명의 경계입니다.
    duskAstronomical: SearchAltitude(Body.Sun, observer, -1, start, searchDays, -18)?.date ?? null,
    dawnAstronomical: SearchAltitude(Body.Sun, observer, +1, start, searchDays, -18)?.date ?? null,
    moonrise: SearchRiseSet(Body.Moon, observer, +1, date, searchDays)?.date ?? null,
    moonset: SearchRiseSet(Body.Moon, observer, -1, date, searchDays)?.date ?? null,
  }
}

// 하늘 지도용 투영(스테레오 투영): 천정이 중심(0, 0), 지평선이 반지름 1인 원이 됩니다.
// 지평선 아래의 천체는 그리지 않으므로 null을 돌려줍니다.
export function projectHorizontal(position: HorizontalPosition): { x: number; y: number } | null {
  if (position.altitude < 0) return null
  // 천정에서 얼마나 떨어졌는지(라디안)
  const zenith = ((90 - position.altitude) * Math.PI) / 180
  // 중심에서의 거리
  const r = Math.tan(zenith / 2)
  const azimuth = (position.azimuth * Math.PI) / 180
  // 하늘을 "올려다본" 지도이므로 동쪽이 왼쪽입니다(땅 지도와 좌우가 반대). 북쪽이 위입니다.
  return { x: -r * Math.sin(azimuth), y: -r * Math.cos(azimuth) }
}

// 어떤 천체(적경·적위)의 시간에 따른 고도 곡선을 구합니다. 고도 차트에 씁니다.
export function altitudeCurve(
  ra: number,
  dec: number,
  site: SiteLike,
  from: Date,
  { hours = 14, stepMin = 15 } = {},
): { date: Date; altitude: number }[] {
  const points: { date: Date; altitude: number }[] = []
  // from부터 hours시간 동안 stepMin분 간격으로 찍습니다.
  for (let minutes = 0; minutes <= hours * 60; minutes += stepMin) {
    const date = new Date(from.getTime() + minutes * MINUTE_MS)
    points.push({ date, altitude: equatorialToHorizontal(ra, dec, date, site).altitude })
  }
  return points
}
