// satellite.js: 궤도 요소(TLE)로 위성 위치를 계산하는 SGP4 라이브러리입니다.
import {
  // 라디안 위도 → 도
  degreesLat,
  // 라디안 경도 → 도
  degreesLong,
  // 지구 고정 좌표 → 관측지에서 본 방위·고도각·거리
  ecfToLookAngles,
  // 관성 좌표(ECI) → 지구 고정 좌표(ECF)
  eciToEcf,
  // 관성 좌표 → 위도·경도·고도
  eciToGeodetic,
  // 그리니치 항성시(지구가 얼마나 돌았는지)
  gstime,
  // 어떤 시각의 위치·속도 계산
  propagate,
  // TLE 두 줄 → 계산용 레코드
  twoline2satrec,
  type SatRec,
} from 'satellite.js'

import { DAY_MS, HOUR_MS, MINUTE_MS } from '@/shared/lib'

import type { LookAngle, OrbitClass, Pass, SatelliteState, SkyTrackPoint } from '../model/types'

// 지구 평균 반지름(km)
const EARTH_RADIUS_KM = 6371
// 도 → 라디안으로 바꿀 때 곱하는 값
const DEG = Math.PI / 180

// TLE를 계산용 레코드로 바꾸는 일은 비싸므로 한 번 만든 것을 기억해 둡니다(메모이제이션).
const cache = new Map<string, SatRec>()

// TLE 두 줄을 satellite.js가 쓰는 레코드로 바꿉니다. 같은 TLE는 다시 만들지 않습니다.
export function toSatrec(line1: string, line2: string): SatRec {
  // 2행에 궤도 요소가 모두 들어 있어 2행만으로 구분할 수 있습니다.
  const key = line2
  let satrec = cache.get(key)
  if (!satrec) {
    satrec = twoline2satrec(line1, line2)
    cache.set(key, satrec)
  }
  return satrec
}

// TLE 2행의 평균 운동(하루에 도는 횟수)과 이심률(궤도가 찌그러진 정도)로 궤도 종류를 나눕니다.
export function classifyOrbit(line2: string): OrbitClass {
  // 이심률은 27~33번째 글자에 소수점 없이 적혀 있습니다(예: 0006317 → 0.0006317).
  const eccentricity = Number(`0.${line2.slice(26, 33).trim()}`)
  // 평균 운동은 53~63번째 글자입니다.
  const meanMotion = Number(line2.slice(52, 63))
  // 많이 찌그러진 궤도는 고타원 궤도(HEO)
  if (eccentricity > 0.25) return 'HEO'
  // 하루 11.25바퀴 이상(주기 128분 이하)이면 저궤도(LEO)
  if (meanMotion >= 11.25) return 'LEO'
  // 하루에 거의 한 바퀴면 정지궤도(GEO)
  if (meanMotion > 0.9 && meanMotion < 1.1) return 'GEO'
  // 그 사이는 중궤도(MEO), 하루 한 바퀴보다 느리면 HEO로 둡니다.
  return meanMotion >= 1.1 ? 'MEO' : 'HEO'
}

// TLE 1행의 기원(epoch: 이 궤도 요소를 잰 시각)을 Date로 바꿉니다.
export function tleEpoch(line1: string): Date {
  // 연도 두 자리
  const yy = Number(line1.slice(18, 20))
  // 그 해의 몇 번째 날인지(소수 포함, 1월 1일 0시가 1.0)
  const day = Number(line1.slice(20, 32))
  // TLE 규칙: 57 미만이면 2000년대, 이상이면 1900년대(첫 인공위성이 1957년)
  const year = yy < 57 ? 2000 + yy : 1900 + yy
  return new Date(Date.UTC(year, 0, 1) + (day - 1) * DAY_MS)
}

// 어떤 시각의 위성 상태(위도·경도·고도·속력)를 구합니다. 계산할 수 없으면 null입니다.
export function stateAt(satrec: SatRec, date: Date): SatelliteState | null {
  const result = propagate(satrec, date)
  // 궤도가 붕괴했거나 요소가 잘못되면 position·velocity가 false로 옵니다.
  if (!result || typeof result.position === 'boolean' || typeof result.velocity === 'boolean') return null
  // 우주에 고정된 좌표를, 지구 자전을 반영해 위도·경도·고도로 바꿉니다.
  const geodetic = eciToGeodetic(result.position, gstime(date))
  const { x, y, z } = result.velocity
  return {
    latitude: degreesLat(geodetic.latitude),
    longitude: degreesLong(geodetic.longitude),
    altitudeKm: geodetic.height,
    // 속도 벡터의 길이가 속력입니다.
    speedKmS: Math.sqrt(x * x + y * y + z * z),
  }
}

// 관측지에서 위성을 올려다본 방향(방위각·고도각)과 거리를 구합니다.
export function lookAngleAt(
  satrec: SatRec,
  date: Date,
  observer: { latitude: number; longitude: number; elevationM: number },
): LookAngle | null {
  const result = propagate(satrec, date)
  if (!result || typeof result.position === 'boolean') return null
  const gmst = gstime(date)
  // satellite.js는 각도를 라디안, 높이를 km로 받습니다.
  const look = ecfToLookAngles(
    { latitude: observer.latitude * DEG, longitude: observer.longitude * DEG, height: observer.elevationM / 1000 },
    eciToEcf(result.position, gmst),
  )
  // 화면에서는 도 단위를 쓰므로 되돌립니다.
  return { azimuth: look.azimuth / DEG, elevation: look.elevation / DEG, rangeKm: look.rangeSat }
}

// 지평선 아래의 점(below)과 위의 점(above) 사이에서 고도각이 0°가 되는 점을 어림합니다(두 점을 직선으로 이음).
// 궤적이 지도 안쪽에서 뚝 끊기지 않고 지평선(테두리)에서 시작하고 끝나게 하려는 것입니다.
function horizonBetween(below: SkyTrackPoint, above: SkyTrackPoint): SkyTrackPoint {
  // below에서 above까지 가는 길의 몇 %에서 0°를 지나는지(0~1)
  const ratio = -below.elevation / (above.elevation - below.elevation)
  // 방위각은 359° → 1°처럼 0°를 넘어갈 수 있으므로, 가까운 쪽으로 도는 차이(-180~180)를 구해 더합니다.
  const turn = ((above.azimuth - below.azimuth + 540) % 360) - 180
  return {
    time: below.time + (above.time - below.time) * ratio,
    azimuth: (below.azimuth + turn * ratio + 360) % 360,
    elevation: 0,
  }
}

// 관측지 하늘에서 위성이 지나가는 길을 구합니다. date 앞뒤 spanMin분을 stepSec 간격으로 훑어,
// 지평선 위에 있는 동안의 점들을 "한 번의 통과"마다 한 묶음으로 돌려줍니다(하늘 지도에 선으로 그림).
// 묶음의 처음과 끝은 지평선(고도각 0°)에 닿은 점입니다. 훑는 범위의 끝에서 아직 떠 있으면 거기서 끊깁니다.
export function skyTrack(
  satrec: SatRec,
  observer: { latitude: number; longitude: number; elevationM: number },
  date: Date,
  { spanMin = 16, stepSec = 20 } = {},
): SkyTrackPoint[][] {
  const runs: SkyTrackPoint[][] = []
  // 지금 채우는 묶음(지평선 아래에 있는 동안은 null)
  let run: SkyTrackPoint[] | null = null
  // 바로 앞 시각의 점(계산하지 못했으면 null)
  let previous: SkyTrackPoint | null = null
  const end = date.getTime() + spanMin * MINUTE_MS
  for (let time = date.getTime() - spanMin * MINUTE_MS; time <= end; time += stepSec * 1000) {
    const look = lookAngleAt(satrec, new Date(time), observer)
    const point = look ? { time, azimuth: look.azimuth, elevation: look.elevation } : null
    if (point && point.elevation >= 0) {
      // 지평선 위: 새 묶음을 시작하면서, 방금 떠올랐다면 지평선에 닿은 점부터 넣습니다.
      if (!run) {
        run = previous && previous.elevation < 0 ? [horizonBetween(previous, point)] : []
        runs.push(run)
      }
      run.push(point)
    } else {
      // 지평선 아래로 내려갔다면 지평선에 닿은 점으로 묶음을 닫습니다.
      if (run && point && previous) run.push(horizonBetween(point, previous))
      run = null
    }
    previous = point
  }
  // 점이 하나뿐인 묶음은 선이 되지 않으므로 뺍니다.
  return runs.filter((points) => points.length > 1)
}

// 두 위성 사이의 직선 거리(km)
export function separationKm(a: SatRec, b: SatRec, date: Date): number | null {
  const pa = propagate(a, date)?.position
  const pb = propagate(b, date)?.position
  if (!pa || !pb || typeof pa === 'boolean' || typeof pb === 'boolean') return null
  // Math.hypot: 좌표 차이로 3차원 거리를 구합니다(피타고라스).
  return Math.hypot(pa.x - pb.x, pa.y - pb.y, pa.z - pb.z)
}

// date를 중심으로 지나온 길(past)과 갈 길(future)을 [경도, 위도] 목록으로 돌려줍니다(지도에 선으로 그림).
export function groundTrack(
  satrec: SatRec,
  date: Date,
  { pastMin, futureMin, stepSec = 45 }: { pastMin: number; futureMin: number; stepSec?: number },
): { past: [number, number][]; future: [number, number][] } {
  // fromMin분 ~ toMin분 구간을 stepSec초 간격으로 찍습니다.
  const collect = (fromMin: number, toMin: number): [number, number][] => {
    const points: [number, number][] = []
    for (let s = fromMin * 60; s <= toMin * 60; s += stepSec) {
      const state = stateAt(satrec, new Date(date.getTime() + s * 1000))
      if (state) points.push([state.longitude, state.latitude])
    }
    return points
  }
  return { past: collect(-pastMin, 0), future: collect(0, futureMin) }
}

// 위성이 지표에서 보이는 범위(가시 영역)의 각반경(도). 위성이 높을수록 넓어집니다.
export function footprintRadiusDeg(altitudeKm: number): number {
  return Math.acos(EARTH_RADIUS_KM / (EARTH_RADIUS_KM + Math.max(0, altitudeKm))) / DEG
}

// 궤도 주기(분). 하루(1440분)를 하루에 도는 횟수로 나눕니다.
export function orbitalPeriodMin(line2: string): number {
  return 1440 / Number(line2.slice(52, 63))
}

// 관측지 상공 통과를 예측합니다. 정지궤도처럼 지평선을 넘나들지 않으면 빈 배열입니다.
// 방법: stepSec 간격으로 성기게 훑어 "기준 고도각 위/아래"가 바뀌는 곳을 찾고,
//       시작·끝은 이분 탐색으로 정수 초까지, 최고 고도는 1초 단위까지 다듬습니다.
// 그래서 훑는 간격이 달라도(통과 표 30초, 일정표 60초) 같은 통과는 같은 시작 시각을 얻습니다.
// 이미 진행 중인 통과는 실제 시작 시각까지 거슬러 찾습니다(시작이 from보다 앞일 수 있음).
export function predictPasses(
  satrec: SatRec,
  observer: { latitude: number; longitude: number; elevationM: number },
  from: Date,
  { hours = 24, minElevation = 10, stepSec = 30, limit = 6 } = {},
): Pass[] {
  const passes: Pass[] = []
  const stepMs = stepSec * 1000
  // 예측을 끝낼 시각
  const end = from.getTime() + hours * HOUR_MS
  // [성능] 경계·최고점 탐색은 같은 초를 여러 번 묻습니다. 위치 계산(SGP4)은 비싸므로 이번 호출 동안 결과를 기억해 둡니다.
  const looks = new Map<number, LookAngle | null>()
  // 어떤 시각(밀리초)의 방위·고도각
  const lookAt = (time: number): LookAngle | null => {
    let look = looks.get(time)
    // undefined는 "아직 계산한 적 없음"입니다(null은 "계산했지만 실패"라서 구분해야 함).
    if (look === undefined) {
      look = lookAngleAt(satrec, new Date(time), observer)
      looks.set(time, look)
    }
    return look
  }
  // 어떤 초의 고도각(계산할 수 없으면 가장 낮은 값)
  const elevationAt = (second: number): number => lookAt(second * 1000)?.elevation ?? -90
  // 어떤 초에 기준 고도각 이상인지
  const isAbove = (second: number): boolean => elevationAt(second) >= minElevation

  // below초는 기준 아래, above초는 기준 이상일 때, 둘 사이에서 "처음 기준 이상이 되는" 정수 초를 찾습니다(이분 탐색).
  const firstAbove = (below: number, above: number): number => {
    while (above - below > 1) {
      // 가운데를 찍어 보고, 위면 오른쪽 끝을, 아래면 왼쪽 끝을 당깁니다.
      const mid = Math.floor((below + above) / 2)
      if (isAbove(mid)) above = mid
      else below = mid
    }
    return above
  }
  // above초는 기준 이상, below초는 기준 아래일 때, 둘 사이에서 "마지막으로 기준 이상인" 정수 초를 찾습니다.
  const lastAbove = (above: number, below: number): number => {
    while (below - above > 1) {
      const mid = Math.floor((above + below) / 2)
      if (isAbove(mid)) above = mid
      else below = mid
    }
    return above
  }
  // [start, finish] 초 안에서 고도각이 가장 높은 정수 초를 찾습니다.
  // 고도각은 올라갔다 내려오는 봉우리 모양이라 삼분 탐색(구간을 셋으로 나눠 낮은 쪽을 버림)을 쓸 수 있습니다.
  const peak = (start: number, finish: number): number => {
    while (finish - start > 2) {
      const left = start + Math.floor((finish - start) / 3)
      const right = finish - Math.floor((finish - start) / 3)
      if (elevationAt(left) < elevationAt(right)) start = left
      else finish = right
    }
    // 남은 두세 칸은 하나씩 비교합니다.
    let best = start
    for (let second = start + 1; second <= finish; second++) if (elevationAt(second) > elevationAt(best)) best = second
    return best
  }
  // 찾은 시작(aos)·끝(los) 초로 통과 정보를 만듭니다.
  // sampledMax: 훑으면서 본 가장 높은 표본의 초. peakFrom: 최고점을 찾기 시작할 초
  // (진행 중인 통과는 표본을 찍기 전의 최고점을 놓치지 않게, 되찾은 시작부터 찾습니다).
  const toPass = (aos: number, los: number, sampledMax: number, peakFrom: number | null): Pass => {
    const aosLook = lookAt(aos * 1000)
    const losLook = lookAt(los * 1000)
    // 진짜 최고점은 가장 높았던 표본의 앞뒤 한 칸 안에 있습니다.
    const maxSecond = peak(Math.max(aos, peakFrom ?? sampledMax - stepSec), Math.min(los, sampledMax + stepSec))
    return {
      aos: new Date(aos * 1000),
      los: new Date(los * 1000),
      maxAt: new Date(maxSecond * 1000),
      maxElevation: lookAt(maxSecond * 1000)?.elevation ?? minElevation,
      aosAzimuth: aosLook?.azimuth ?? 0,
      losAzimuth: losLook?.azimuth ?? 0,
    }
  }

  // 진행 중인 통과의 시작 초(없으면 null)
  let aos: number | null = null
  let peakFrom: number | null = null
  // 지금 통과에서 가장 높았던 표본의 초와 고도각
  let sampledMax = 0
  let sampledMaxElevation = -90
  // 바로 앞 표본의 초
  let previous: number | null = null
  // 표본을 정수 초에 맞춰 찍어, 위·아래 판정과 경계 탐색이 같은 초를 쓰게 합니다.
  for (let t = Math.ceil(from.getTime() / 1000) * 1000; t <= end && passes.length < limit; t += stepMs) {
    const look = lookAt(t)
    if (!look) continue
    const second = t / 1000
    const above = look.elevation >= minElevation
    if (above && aos === null) {
      // 아래에 있다가 위로 올라옴 → 통과 시작
      if (previous === null) {
        // 첫 표본부터 위에 있으면 이미 진행 중인 통과입니다. 기준 아래가 나올 때까지 거슬러 올라가 시작을 찾습니다(최대 2시간).
        let back = second
        while (isAbove(back) && second - back < 7200) back -= stepSec
        aos = isAbove(back) ? second : firstAbove(back, back + stepSec)
        peakFrom = aos
      } else {
        // 앞 표본(아래)과 이번 표본(위) 사이에서 정확한 시작 초를 찾습니다.
        aos = firstAbove(previous, second)
        peakFrom = null
      }
      sampledMax = second
      sampledMaxElevation = look.elevation
    } else if (above && aos !== null) {
      // 통과 중 → 가장 높은 표본을 갱신합니다.
      if (look.elevation > sampledMaxElevation) {
        sampledMax = second
        sampledMaxElevation = look.elevation
      }
    } else if (!above && aos !== null) {
      // 위에 있다가 아래로 내려감 → 통과 끝. 정확한 끝 초를 찾아 목록에 넣습니다.
      passes.push(toPass(aos, lastAbove(previous ?? second - stepSec, second), sampledMax, peakFrom))
      aos = null
      sampledMaxElevation = -90
    }
    previous = second
  }
  // 예측 구간이 끝날 때까지도 위에 있으면 마지막 표본을 끝으로 둡니다.
  if (aos !== null && passes.length < limit && previous !== null) passes.push(toPass(aos, previous, sampledMax, peakFrom))
  return passes
}

// 지구 반지름을 1로 둔 3D 좌표입니다. three.js처럼 y가 북극 방향이고, x는 춘분점 방향입니다.
// [x: number, …]처럼 이름을 붙인 튜플은 자리마다 뜻을 알려 줍니다.
export type ScenePoint = [x: number, y: number, z: number]

// 관성 좌표(ECI, km)를 화면 좌표로 옮깁니다.
// 축 이름을 바꿔도 오른손 좌표계가 유지되도록 z(북)를 y로, y를 -z로 둡니다.
function toScene({ x, y, z }: { x: number; y: number; z: number }): ScenePoint {
  return [x / EARTH_RADIUS_KM, z / EARTH_RADIUS_KM, -y / EARTH_RADIUS_KM]
}

// 어떤 시각의 위성 위치를 3D 화면 좌표로 구합니다.
export function scenePosition(satrec: SatRec, date: Date): ScenePoint | null {
  const result = propagate(satrec, date)
  if (!result || typeof result.position === 'boolean') return null
  return toScene(result.position)
}

// 지금부터 한 바퀴 동안의 궤도를 점으로 나눕니다(지구본에 궤도 고리를 그림).
// 관성 좌표라서 지구 자전과 상관없이 닫힌 고리가 됩니다.
export function orbitPath(satrec: SatRec, date: Date, steps = 120): ScenePoint[] {
  // satrec.no는 평균 운동(라디안/분). 한 바퀴(2π)를 나누면 주기(분)가 나옵니다.
  const periodMs = ((2 * Math.PI) / satrec.no) * 60_000
  const points: ScenePoint[] = []
  for (let step = 0; step <= steps; step++) {
    const point = scenePosition(satrec, new Date(date.getTime() + (periodMs * step) / steps))
    if (point) points.push(point)
  }
  return points
}

// 그리니치 항성시(라디안). 지구본을 실제 자전 각도만큼 돌려 대륙 위치를 맞출 때 씁니다.
export function earthRotation(date: Date): number {
  return gstime(date)
}
