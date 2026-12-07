// GeoPermissibleObjects: d3-geo가 그릴 수 있는 도형(GeoJSON)의 타입
import type { GeoPermissibleObjects } from 'd3-geo'

import { groundTrack, orbitalPeriodMin, toSatrec, type Satellite } from '@/entities/satellite'

// 지도에 그릴 궤적 도형 두 개
export interface TrackGeometry {
  // 지나온 길
  past: GeoPermissibleObjects
  // 갈 길
  future: GeoPermissibleObjects
}

// 추적 위성의 궤적을 만들어 주는 도구입니다.
// 지난 궤적은 주기의 0.4만큼, 앞으로의 궤적은 한 주기만큼 그립니다.
// [성능] 궤적은 점 150개쯤을 계산해야 해서, 같은 위성이면 15초 동안은 지난 결과를 다시 씁니다(지도는 0.25초마다 그림).
export function createTrackGeometry() {
  // 마지막으로 만든 결과와 그 이름표(key)
  let cache: (TrackGeometry & { key: string }) | null = null

  return {
    at(satellite: Satellite, now: Date): TrackGeometry {
      // 이름표: "위성 번호:15초 단위 시각". 둘 다 같으면 같은 결과입니다.
      const key = `${satellite.noradId}:${Math.floor(now.getTime() / 15_000)}`
      if (cache?.key === key) return cache
      const period = orbitalPeriodMin(satellite.line2)
      const track = groundTrack(toSatrec(satellite.line1, satellite.line2), now, {
        pastMin: period * 0.4,
        futureMin: period,
        // 한 주기를 150점쯤으로 나누되 20초보다 촘촘하지는 않게 합니다(정지궤도처럼 주기가 길면 간격도 길어짐).
        stepSec: Math.max(20, (period * 60) / 150),
      })
      cache = {
        key,
        // LineString: 점들을 차례로 이은 선
        past: { type: 'LineString', coordinates: track.past },
        future: { type: 'LineString', coordinates: track.future },
      }
      return cache
    },
    // 추적 위성이 바뀌면 기억을 지웁니다.
    clear(): void {
      cache = null
    },
  }
}
