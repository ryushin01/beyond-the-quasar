// orbit 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 궤도 계산의 핵심: TLE 해석, SGP4 전파(ISS 고도·속도가 물리적으로 맞는지), 통과 예측의 경계 시각, 3D 궤도 좌표를 확인합니다.

import { describe, expect, it } from 'vitest'

import {
  classifyOrbit,
  footprintRadiusDeg,
  groundTrack,
  lookAngleAt,
  orbitalPeriodMin,
  orbitPath,
  predictPasses,
  scenePosition,
  skyTrack,
  stateAt,
  tleEpoch,
  toSatrec,
} from './orbit'

// ISS, 고정된 예시 TLE
const LINE1 = '1 25544U 98067A   26309.50000000  .00016717  00000+0  10270-3 0  9990'
const LINE2 = '2 25544  51.6400 208.9163 0006317  69.9862  25.2906 15.49000000 10000'
const GEO2 = '2 43823   0.0100  90.0000 0001000 100.0000 200.0000  1.00270000 10000'
const GPS2 = '2 28874  55.0000  90.0000 0100000 100.0000 200.0000  2.00560000 10000'
const HEO2 = '2 99999  63.4000  90.0000 7000000 270.0000  10.0000  2.00600000 10000'

const EPOCH = new Date('2026-11-05T12:00:00Z')
const DAEJEON = { latitude: 36.35, longitude: 127.38, elevationM: 70 }

describe('궤도 분류', () => {
  it('평균 운동과 이심률로 궤도를 나눈다', () => {
    expect(classifyOrbit(LINE2)).toBe('LEO')
    expect(classifyOrbit(GEO2)).toBe('GEO')
    expect(classifyOrbit(GPS2)).toBe('MEO')
    expect(classifyOrbit(HEO2)).toBe('HEO')
  })
})

describe('TLE 해석', () => {
  it('기원을 날짜로 변환한다', () => {
    expect(tleEpoch(LINE1).toISOString()).toBe('2026-11-05T12:00:00.000Z')
  })

  it('주기를 계산한다', () => {
    expect(orbitalPeriodMin(LINE2)).toBeCloseTo(92.96, 1)
  })
})

describe('전파', () => {
  const satrec = toSatrec(LINE1, LINE2)

  it('ISS의 고도와 속도가 물리적으로 맞다', () => {
    const state = stateAt(satrec, EPOCH)!
    expect(state.altitudeKm).toBeGreaterThan(380)
    expect(state.altitudeKm).toBeLessThan(450)
    expect(state.speedKmS).toBeGreaterThan(7.5)
    expect(state.speedKmS).toBeLessThan(7.8)
    expect(Math.abs(state.latitude)).toBeLessThanOrEqual(51.7)
  })

  it('궤적은 과거와 미래를 현재 위치에서 잇는다', () => {
    const track = groundTrack(satrec, EPOCH, { pastMin: 10, futureMin: 10, stepSec: 60 })
    expect(track.past).toHaveLength(11)
    expect(track.future).toHaveLength(11)
    expect(track.past.at(-1)).toEqual(track.future[0])
  })

  it('가시 범위 각반경을 계산한다', () => {
    expect(footprintRadiusDeg(420)).toBeCloseTo(20.2, 0)
    expect(footprintRadiusDeg(0)).toBe(0)
  })
})

describe('통과 예측', () => {
  const satrec = toSatrec(LINE1, LINE2)

  it('통과는 시간순이고 최고 고도는 기준 이상이다', () => {
    const passes = predictPasses(satrec, DAEJEON, EPOCH, { hours: 24, minElevation: 10, stepSec: 30 })
    expect(passes.length).toBeGreaterThan(0)
    for (const pass of passes) {
      expect(pass.los.getTime()).toBeGreaterThanOrEqual(pass.aos.getTime())
      expect(pass.maxElevation).toBeGreaterThanOrEqual(10)
      const look = lookAngleAt(satrec, pass.maxAt, DAEJEON)!
      expect(look.elevation).toBeCloseTo(pass.maxElevation, 5)
    }
  })

  it('시작·끝은 고도각 10°를 넘는 경계의 정수 초다', () => {
    const passes = predictPasses(satrec, DAEJEON, EPOCH, { hours: 24, minElevation: 10, stepSec: 30 })
    const elevation = (ms: number) => lookAngleAt(satrec, new Date(ms), DAEJEON)!.elevation
    for (const pass of passes.slice(1)) {
      expect(pass.aos.getTime() % 1000).toBe(0)
      expect(elevation(pass.aos.getTime())).toBeGreaterThanOrEqual(10)
      expect(elevation(pass.aos.getTime() - 1000)).toBeLessThan(10)
      expect(elevation(pass.los.getTime())).toBeGreaterThanOrEqual(10)
      expect(elevation(pass.los.getTime() + 1000)).toBeLessThan(10)
    }
  })

  it('훑는 간격이 달라도(30초·60초) 같은 통과는 같은 시작·끝 시각이다(달력 일정이 겹치지 않게)', () => {
    const fine = predictPasses(satrec, DAEJEON, EPOCH, { hours: 24, stepSec: 30, limit: 20 })
    const coarse = predictPasses(satrec, DAEJEON, EPOCH, { hours: 24, stepSec: 60, limit: 20 })
    const key = (pass: { aos: Date; los: Date }) => `${pass.aos.toISOString()}~${pass.los.toISOString()}`
    expect(coarse.length).toBeGreaterThan(0)
    for (const pass of coarse) expect(fine.map(key)).toContain(key(pass))
  })

  it('이미 진행 중인 통과는 실제 시작 시각까지 거슬러 찾는다', () => {
    const [first] = predictPasses(satrec, DAEJEON, EPOCH, { hours: 24, stepSec: 30 })
    const middle = new Date((first!.aos.getTime() + first!.los.getTime()) / 2)
    const [inProgress] = predictPasses(satrec, DAEJEON, middle, { hours: 3, stepSec: 30 })
    expect(inProgress!.aos.toISOString()).toBe(first!.aos.toISOString())
    expect(inProgress!.aos.getTime()).toBeLessThan(middle.getTime())
  })

  it('내려가는 중에 예측을 시작해도 앞선 최고점을 찾는다', () => {
    const [first] = predictPasses(satrec, DAEJEON, EPOCH, { hours: 24, stepSec: 30 })
    // 최고점보다 3분(표본 간격의 여섯 배) 뒤에서 시작
    const descending = new Date(first!.maxAt.getTime() + 180_000)
    expect(descending.getTime()).toBeLessThan(first!.los.getTime())
    const [inProgress] = predictPasses(satrec, DAEJEON, descending, { hours: 3, stepSec: 30 })
    expect(Math.abs(inProgress!.maxAt.getTime() - first!.maxAt.getTime())).toBeLessThanOrEqual(2000)
    expect(inProgress!.maxElevation).toBeCloseTo(first!.maxElevation, 2)
  })

  it('시작 시각에 밀리초가 있어도 경계는 같은 정수 초다', () => {
    const exact = predictPasses(satrec, DAEJEON, EPOCH, { hours: 24, stepSec: 30 })
    const shifted = predictPasses(satrec, DAEJEON, new Date(EPOCH.getTime() + 700), { hours: 24, stepSec: 30 })
    expect(shifted.map((pass) => pass.aos.toISOString())).toEqual(exact.map((pass) => pass.aos.toISOString()))
  })

  it('기준 고도를 넘지 못하면 비어 있다', () => {
    expect(predictPasses(satrec, DAEJEON, EPOCH, { hours: 3, minElevation: 89.9 })).toEqual([])
  })
})

describe('3D 궤도', () => {
  const satrec = toSatrec(LINE1, LINE2)
  const radius = ([x, y, z]: number[]) => Math.hypot(x as number, y as number, z as number)

  it('지구 반지름을 1로 두어 ISS는 약 1.06 거리에 있다', () => {
    const point = scenePosition(satrec, EPOCH)
    expect(point).not.toBeNull()
    expect(radius(point!)).toBeGreaterThan(1.05)
    expect(radius(point!)).toBeLessThan(1.08)
  })

  it('한 바퀴를 나눈 점은 처음과 끝이 거의 같은 닫힌 고리다', () => {
    const path = orbitPath(satrec, EPOCH, 60)
    expect(path).toHaveLength(61)
    const [first, last] = [path[0]!, path.at(-1)!]
    expect(Math.hypot(first[0] - last[0], first[1] - last[1], first[2] - last[2])).toBeLessThan(0.02)
  })

  it('y축이 북극이라 경사각 51.6°이면 y 최댓값이 반지름의 sin(51.6°) 근처다', () => {
    const path = orbitPath(satrec, EPOCH, 240)
    const top = Math.max(...path.map((point) => point[1]))
    expect(top / radius(path[0]!)).toBeCloseTo(Math.sin((51.64 * Math.PI) / 180), 1)
  })
})

describe('skyTrack', () => {
  const satrec = toSatrec(LINE1, LINE2)
  // 다음 통과의 한가운데 시각
  const pass = predictPasses(satrec, DAEJEON, EPOCH, { minElevation: 0 })[0]!
  const middle = new Date((pass.aos.getTime() + pass.los.getTime()) / 2)

  it('통과 중인 위성의 길은 지평선에서 시작해 지평선에서 끝난다', () => {
    const runs = skyTrack(satrec, DAEJEON, middle)
    const run = runs.find((points) => points[0]!.time <= middle.getTime() && middle.getTime() <= points.at(-1)!.time)!
    expect(run).toBeDefined()
    expect(run[0]!.elevation).toBe(0)
    expect(run.at(-1)!.elevation).toBe(0)
    // 가운데는 지평선 위이고, 시각은 차례로 늘어납니다.
    expect(Math.max(...run.map((point) => point.elevation))).toBeGreaterThan(0)
    const times = run.map((point) => point.time)
    expect(times).toEqual([...times].sort((a, b) => a - b))
  })

  it('길의 시작·끝 시각은 통과 예측의 시작·끝과 20초 안으로 맞는다', () => {
    const run = skyTrack(satrec, DAEJEON, middle).find((points) => points[0]!.time <= middle.getTime())!
    expect(Math.abs(run[0]!.time - pass.aos.getTime())).toBeLessThan(20_000)
    expect(Math.abs(run.at(-1)!.time - pass.los.getTime())).toBeLessThan(20_000)
  })

  it('방위각은 0~360° 안에 있다(북쪽을 넘어가는 길도)', () => {
    const points = skyTrack(satrec, DAEJEON, middle, { spanMin: 60 }).flat()
    expect(points.every((point) => point.azimuth >= 0 && point.azimuth < 360)).toBe(true)
  })

  it('그 사이 떠오르지 않으면 빈 배열이다', () => {
    // 통과가 끝나고 20분 뒤의 앞뒤 2분
    expect(skyTrack(satrec, DAEJEON, new Date(pass.los.getTime() + 20 * 60_000), { spanMin: 2 })).toEqual([])
  })

  it('계산할 수 없는 궤도 요소는 빈 배열이다', () => {
    expect(skyTrack(toSatrec('x', 'y'), DAEJEON, middle)).toEqual([])
  })
})
