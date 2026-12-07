import { bodyPosition, BRIGHT_STARS, CONSTELLATIONS, localSiderealHours, PLANETS, type SkyBodyName } from '@/entities/sky'

import { createFieldStars, toAltAz, type AltAz } from './sky-view'

// 하늘에 놓인 별자리 하나: 이름과, 지평 좌표로 바꾼 선들
export interface PlacedConstellation {
  name: string
  paths: AltAz[][]
}

// 어떤 시각·관측지에서 본 하늘 전체입니다. 캔버스에 그릴 때 이 값을 그대로 씁니다.
export interface SkyScene {
  constellations: PlacedConstellation[]
  // 이름표를 다는 밝은 별
  stars: (AltAz & { name: string; magnitude: number })[]
  // 배경에 흩뿌리는 별
  field: (AltAz & { size: number; phase: number })[]
  // 달과 행성
  bodies: (AltAz & { name: SkyBodyName })[]
  // 점의 절반 넘게 지평선 위에 있는(= 지금 보이는) 별자리 이름
  visibleNames: string[]
}

// bodyPosition의 세 번째 인자(관측지) 타입을 그대로 빌려 옵니다.
type Site = Parameters<typeof bodyPosition>[2]

// 그릴 천체: 달과 행성(해는 밤하늘 그림이라 뺌)
const BODIES: readonly SkyBodyName[] = ['Moon', ...PLANETS]
// 배경 별 1,100개. 모듈을 불러올 때 한 번만 만듭니다.
const FIELD_STARS = createFieldStars(1100)
// 이보다 밝은(등급이 작은) 별에만 이름표를 답니다.
const LABELLED_MAGNITUDE = 2.1

// 아직 계산하기 전의 빈 하늘
export const EMPTY_SKY: SkyScene = { constellations: [], stars: [], field: [], bodies: [], visibleNames: [] }

// 그 시각 그 관측지의 하늘을 계산합니다.
export function placeSky(date: Date, site: Site): SkyScene {
  // 지방 항성시는 한 번만 구해 모든 별에 함께 씁니다.
  const sidereal = localSiderealHours(date, site.longitude)
  // 적도 좌표 → 지평 좌표
  const place = (ra: number, dec: number): AltAz => toAltAz(ra, dec, sidereal, site.latitude)
  const constellations = CONSTELLATIONS.map((item) => ({
    name: item.name,
    paths: item.paths.map((path) => path.map(([ra, dec]) => place(ra, dec))),
  }))
  return {
    constellations,
    stars: BRIGHT_STARS.filter((star) => star.magnitude < LABELLED_MAGNITUDE).map((star) => ({
      ...place(star.ra, star.dec),
      name: star.name,
      magnitude: star.magnitude,
    })),
    field: FIELD_STARS.map((star) => ({ ...place(star.ra, star.dec), size: star.size, phase: star.phase })),
    // 달·행성은 움직이는 천체라 천문 라이브러리로 정확히 구합니다.
    bodies: BODIES.map((name) => ({ ...bodyPosition(name, date, site), name })),
    visibleNames: constellations
      .filter((item) => {
        // flat(): 선 여러 가닥의 점들을 한 배열로 폅니다.
        const points = item.paths.flat()
        return points.filter((point) => point.altitude > 0).length > points.length / 2
      })
      .map((item) => item.name),
  }
}
