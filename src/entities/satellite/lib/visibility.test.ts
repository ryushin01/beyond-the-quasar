// visibility 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 맨눈으로 보이는 통과인지 판단하는 로직(관측지는 어둡고 위성은 햇빛을 받아야 함)을 실제 천문 상황으로 확인합니다.

import { describe, expect, it } from 'vitest'

import { AEHF_FIXTURE, ISS_FIXTURE } from '../model/fixtures'
import type { Pass } from '../model/types'
import { lookAngleAt, predictPasses, stateAt, toSatrec } from './orbit'
import {
  apparentMagnitude,
  isSunlit,
  isVisiblePass,
  NAKED_EYE_LIMIT,
  passBrightness,
  standardMagnitude,
  sunAltitude,
  viewGeometry,
} from './visibility'

const geo = toSatrec(AEHF_FIXTURE.line1, AEHF_FIXTURE.line2)
const daejeon = { latitude: 36.35, longitude: 127.38, elevationM: 70 }
const scan = (start: string, hours: number, stepMin: number) =>
  Array.from({ length: (hours * 60) / stepMin }, (_, index) => new Date(Date.parse(start) + index * stepMin * 60_000))
const passAt = (maxAt: Date): Pass => ({ aos: maxAt, los: maxAt, maxAt, maxElevation: 40, aosAzimuth: 0, losAzimuth: 0 })

describe('위성 그림자', () => {
  it('정지궤도 위성은 춘분 무렵 하루에 한 번(자정 근처, 1시간 남짓) 지구 그림자에 들어간다', () => {
    const shadow = scan('2026-03-20T00:00:00Z', 24, 5).filter((date) => isSunlit(geo, date) === false)
    expect(shadow.length).toBeGreaterThan(6)
    expect(shadow.length).toBeLessThan(20)
    // 한 덩어리로 이어진 구간
    expect(shadow.at(-1)!.getTime() - shadow[0]!.getTime()).toBeLessThan(2 * 3_600_000)
  })

  it('하지에는 정지궤도 위성이 하루 내내 햇빛을 받는다', () => {
    expect(scan('2026-06-21T00:00:00Z', 24, 10).every((date) => isSunlit(geo, date) === true)).toBe(true)
  })
})

describe('관측지의 해 고도', () => {
  it('대전 정오(03Z)에는 해가 떠 있고 자정(15Z)에는 지평선 아래 깊이 있다', () => {
    expect(sunAltitude(daejeon, new Date('2026-11-16T03:00:00Z'))).toBeGreaterThan(20)
    expect(sunAltitude(daejeon, new Date('2026-11-16T15:00:00Z'))).toBeLessThan(-30)
  })
})

describe('맨눈 통과', () => {
  it('관측지가 어둡고 위성이 햇빛을 받으면 보인다', () => {
    expect(isVisiblePass(geo, passAt(new Date('2026-06-21T15:00:00Z')), daejeon)).toBe(true)
  })

  it('낮에는 보이지 않는다', () => {
    expect(isVisiblePass(geo, passAt(new Date('2026-06-21T03:00:00Z')), daejeon)).toBe(false)
  })

  it('위성이 지구 그림자 안에 있으면 하늘이 어두워도 보이지 않는다', () => {
    const shadowed = scan('2026-03-20T00:00:00Z', 24, 5).find((date) => isSunlit(geo, date) === false)!
    // 위성 바로 아래 지점은 그 순간 한밤중입니다.
    const below = stateAt(geo, shadowed)!
    const site = { latitude: below.latitude, longitude: below.longitude, elevationM: 0 }
    expect(sunAltitude(site, shadowed)).toBeLessThan(-6)
    expect(isVisiblePass(geo, passAt(shadowed), site)).toBe(false)
  })
})

describe('위성 밝기 어림', () => {
  const iss = toSatrec(ISS_FIXTURE.line1, ISS_FIXTURE.line2)

  describe('standardMagnitude', () => {
    it('밝기가 알려진 위성은 그 값을 쓴다', () => {
      expect(standardMagnitude({ noradId: 25544, rcsM2: 399, category: 'crewed' })).toEqual({ value: -1.8, source: 'known' })
    })

    it('레이더 단면적이 있으면 그것으로 어림하고, 클수록 밝다(등급이 작다)', () => {
      const small = standardMagnitude({ noradId: 1, rcsM2: 1, category: 'science' })
      const large = standardMagnitude({ noradId: 2, rcsM2: 100, category: 'science' })
      expect(small.source).toBe('rcs')
      // 넓이가 100배면 5등급 밝습니다.
      expect(small.value - large.value).toBeCloseTo(5, 5)
      // 1 m²짜리 물체는 1,000 km에서 맨눈으로 보이지 않을 만큼 어둡습니다.
      expect(small.value).toBeGreaterThan(NAKED_EYE_LIMIT)
    })

    it('자료가 없으면 분류별 대푯값을 쓴다', () => {
      expect(standardMagnitude({ noradId: 3, rcsM2: null, category: 'navigation' })).toEqual({ value: 6, source: 'typical' })
      expect(standardMagnitude({ noradId: 4, rcsM2: 0, category: 'military' }).source).toBe('typical')
    })
  })

  describe('apparentMagnitude', () => {
    it('1,000 km·위상각 90°에서는 기준 등급 그대로다', () => {
      expect(apparentMagnitude(3, 1000, 90)).toBeCloseTo(3, 10)
    })

    it('거리가 10배 멀어지면 5등급 어두워진다', () => {
      expect(apparentMagnitude(3, 10_000, 90) - apparentMagnitude(3, 1000, 90)).toBeCloseTo(5, 10)
    })

    it('정면으로 햇빛을 받을수록 밝고, 뒤에서 비추면 아주 어둡지만 값은 유한하다', () => {
      expect(apparentMagnitude(3, 1000, 0)).toBeLessThan(apparentMagnitude(3, 1000, 90))
      expect(apparentMagnitude(3, 1000, 150)).toBeGreaterThan(apparentMagnitude(3, 1000, 90))
      expect(Number.isFinite(apparentMagnitude(3, 1000, 180))).toBe(true)
    })
  })

  describe('viewGeometry', () => {
    it('거리는 방위·고도각 계산의 거리와 같고, 위상각은 0~180° 안이다', () => {
      const date = new Date('2026-11-05T12:00:00Z')
      const view = viewGeometry(iss, date, daejeon)!
      expect(view.rangeKm).toBeCloseTo(lookAngleAt(iss, date, daejeon)!.rangeKm, 0)
      expect(view.phaseDeg).toBeGreaterThanOrEqual(0)
      expect(view.phaseDeg).toBeLessThanOrEqual(180)
    })

    it('계산할 수 없는 궤도 요소는 null이다', () => {
      expect(viewGeometry(toSatrec('x', 'y'), new Date('2026-11-05T12:00:00Z'), daejeon)).toBeNull()
    })
  })

  describe('passBrightness', () => {
    // 열흘 동안의 ISS 통과 가운데 보일 수 있는 것과 없는 것을 하나씩 고릅니다.
    const passes = predictPasses(iss, daejeon, new Date('2026-11-05T12:00:00Z'), { hours: 240, limit: 80 })
    const seen = passes.find((pass) => isVisiblePass(iss, pass, daejeon))
    const unseen = passes.find((pass) => !isVisiblePass(iss, pass, daejeon))

    it('보일 수 있는 ISS 통과는 맨눈으로 보이는 밝기다', () => {
      expect(seen).toBeDefined()
      const brightness = passBrightness(ISS_FIXTURE, iss, seen!, daejeon)!
      expect(brightness.source).toBe('known')
      expect(brightness.nakedEye).toBe(true)
      // 금성(-4.6)보다 밝지는 않고, 맨눈 한계보다는 훨씬 밝습니다.
      expect(brightness.magnitude).toBeGreaterThan(-6)
      expect(brightness.magnitude).toBeLessThan(3)
    })

    it('하늘이 밝거나 위성이 그림자 안이면 null이다', () => {
      expect(unseen).toBeDefined()
      expect(passBrightness(ISS_FIXTURE, iss, unseen!, daejeon)).toBeNull()
    })

    it('같은 통과라도 작은 위성은 맨눈으로 보이지 않는다', () => {
      const tiny = passBrightness({ noradId: 99, rcsM2: 0.1, category: 'science' }, iss, seen!, daejeon)!
      expect(tiny.source).toBe('rcs')
      expect(tiny.nakedEye).toBe(false)
    })
  })
})
