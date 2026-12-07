// d3-geo: 경도·위도를 화면 좌표로 바꾸고(투영) 지도 도형을 그리는 라이브러리입니다.
import { geoCircle, geoGraticule10, geoPath, type GeoProjection } from 'd3-geo'
// feature: 압축된 지도 형식(TopoJSON)을 그릴 수 있는 형식(GeoJSON)으로 풀어 줍니다.
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
// 세계 육지 윤곽 데이터(1:1.1억 축척의 가벼운 판)
import landTopology from 'world-atlas/land-110m.json'

import { footprintRadiusDeg, stateAt, toSatrec, type Satellite, type SatelliteState } from '@/entities/satellite'

import type { MapMode } from './projection'
import type { TrackGeometry } from './track'

// JSON 모듈은 타입 정보가 없어(shims.d.ts에서 unknown) 지도 데이터 타입이라고 알려 줍니다.
const topology = landTopology as unknown as Topology<{ land: GeometryCollection }>
// 육지 도형. 모듈을 불러올 때 한 번만 풀어 둡니다.
const land = feature(topology, topology.objects.land)
// 10° 간격의 경위선 도형
const graticule = geoGraticule10()

// 지도에 쓰는 색 묶음. 화면 테마의 CSS 변수에서 읽어 옵니다(밝은·어두운 테마를 따라가게).
export interface MapPalette {
  ink: string
  line: string
  lineStrong: string
  signal: string
  alert: string
  raised: string
  night: string
}

// 요소에 적용된 CSS 변수 값을 읽어 색 묶음으로 만듭니다. 캔버스는 CSS 변수를 직접 쓸 수 없기 때문입니다.
export function readPalette(element: Element): MapPalette {
  const style = getComputedStyle(element)
  const read = (name: string): string => style.getPropertyValue(name).trim()
  return {
    ink: read('--ink'),
    line: read('--line'),
    lineStrong: read('--line-strong'),
    signal: read('--signal'),
    alert: read('--alert'),
    raised: read('--raised'),
    night: read('--night'),
  }
}

// 지도 한 장을 그리는 데 필요한 모든 재료
export interface MapScene {
  // 경도·위도 → 화면 좌표 변환기
  projection: GeoProjection
  // 평면 지도인지 지구본인지
  mode: MapMode
  palette: MapPalette
  now: Date
  // 태양 바로 아래 지점. 그 반대쪽 반구를 밤으로 칠합니다.
  sun: { latitude: number; longitude: number }
  satellites: readonly Satellite[]
  // 추적 위성 번호. 이 위성은 캔버스의 점 대신 DOM 표식(깜빡이는 원)으로 올립니다.
  trackedId: number | undefined
  // 추적 위성의 지금 상태와 궤적. 궤도 계산에 실패하면 null이라 궤적·가시 범위를 그리지 않습니다.
  track: (TrackGeometry & { state: SatelliteState }) | null
  site: { latitude: number; longitude: number }
}

// 화면에 놓인 위성 하나
export interface PlacedSatellite {
  satellite: Satellite
  x: number
  y: number
}

// 그린 뒤 돌려주는 결과
export interface MapPaintResult {
  // 화면에 보이는 위성들의 자리(마우스로 고를 때 씀)
  positions: PlacedSatellite[]
  // 추적 위성의 화면 자리. 지구본 뒤쪽이거나 궤도 계산에 실패하면 null
  trackedPoint: [number, number] | null
}

// [성능] 임무 시계는 0.25초에 한 번 바뀌지만, 지구본 회전 연출이나 끌기·확대 중에는 같은 시각으로 초당 60번 그립니다.
// 위성 수백 개의 위치 계산(SGP4)을 그때마다 되풀이하지 않도록, "같은 목록 + 같은 시각"이면 지난 결과를 다시 씁니다.
let stateCache: { satellites: readonly Satellite[]; time: number; states: (SatelliteState | null)[] } | null = null

function statesAt(satellites: readonly Satellite[], now: Date): (SatelliteState | null)[] {
  const time = now.getTime()
  if (stateCache?.satellites !== satellites || stateCache.time !== time) {
    stateCache = { satellites, time, states: satellites.map((satellite) => stateAt(toSatrec(satellite.line1, satellite.line2), now)) }
  }
  return stateCache.states
}

// 지도 한 장을 그립니다.
// 순서: 바다 → 땅 → 경위선 → 밤 → 테두리 → 추적 궤적과 가시 범위 → 위성(군사는 마름모, 나머지는 원) → 지상국
// 캔버스는 나중에 그린 것이 위에 덮이므로 순서가 곧 겹침 순서입니다.
export function paintMap(context: CanvasRenderingContext2D, scene: MapScene): MapPaintResult {
  const { projection, palette } = scene
  // 두 번째 인자로 캔버스 문맥을 주면, path(도형)를 부를 때 그 문맥에 바로 선을 긋습니다.
  const path = geoPath(projection, context)

  // 바다(지구 전체 윤곽)
  context.beginPath()
  path({ type: 'Sphere' })
  context.fillStyle = palette.raised
  context.fill()

  // 땅
  context.beginPath()
  path(land)
  context.fillStyle = palette.lineStrong
  context.fill()

  // 경위선
  context.beginPath()
  path(graticule)
  context.strokeStyle = palette.line
  context.lineWidth = 0.5
  context.stroke()

  // 밤 지역: 태양 반대쪽 지점을 중심으로 반지름 90°인 원(= 반구)
  context.beginPath()
  path(
    geoCircle()
      .center([scene.sun.longitude + 180, -scene.sun.latitude])
      .radius(90)(),
  )
  context.fillStyle = palette.night
  context.fill()

  // 지구 테두리
  context.beginPath()
  path({ type: 'Sphere' })
  context.strokeStyle = palette.lineStrong
  context.lineWidth = 1
  context.stroke()

  if (scene.track) paintTrack(context, path, scene.track, palette)

  // 문맥 없이 만든 geoPath는 도형을 글자로 돌려주는데, 잘려서 안 보이는 점이면 null을 줍니다.
  // 지구본 뒤쪽 반구인지 가리는 데 씁니다. [성능] 점마다 새로 만들지 않게 한 번만 만들어 둡니다.
  const hitTest = scene.mode === 'globe' ? geoPath(projection) : null
  // 경도·위도를 화면 좌표로. 지구본에서 뒤쪽 반구의 점은 null(숨김)
  const visible = (longitude: number, latitude: number): [number, number] | null => {
    if (hitTest && hitTest({ type: 'Point', coordinates: [longitude, latitude] }) === null) return null
    return projection([longitude, latitude])
  }

  const positions: PlacedSatellite[] = []
  const states = statesAt(scene.satellites, scene.now)
  // entries(): [순번, 값] 쌍으로 돌아, 같은 순번의 상태를 꺼낼 수 있습니다.
  for (const [index, satellite] of scene.satellites.entries()) {
    const state = states[index]
    // 위치를 계산하지 못한 위성은 건너뜁니다.
    if (!state) continue
    const point = visible(state.longitude, state.latitude)
    if (!point) continue
    const [x, y] = point
    positions.push({ satellite, x, y })
    // 추적 위성은 자리만 기억하고 그리지는 않습니다(DOM 표식이 대신함).
    if (satellite.noradId === scene.trackedId) continue
    if (satellite.category === 'military') {
      // 군사 위성: 경고색 마름모(위 → 오른쪽 → 아래 → 왼쪽 꼭짓점을 이음)
      context.fillStyle = palette.alert
      context.beginPath()
      context.moveTo(x, y - 4)
      context.lineTo(x + 4, y)
      context.lineTo(x, y + 4)
      context.lineTo(x - 4, y)
      context.closePath()
      context.fill()
    } else {
      // 그 밖: 작은 원
      context.fillStyle = palette.ink
      context.beginPath()
      context.arc(x, y, 2, 0, Math.PI * 2)
      context.fill()
    }
  }

  // 지상국: 속이 빈 네모
  const sitePoint = visible(scene.site.longitude, scene.site.latitude)
  if (sitePoint) {
    context.strokeStyle = palette.ink
    context.lineWidth = 1.5
    context.strokeRect(sitePoint[0] - 4, sitePoint[1] - 4, 8, 8)
  }

  return { positions, trackedPoint: scene.track ? visible(scene.track.state.longitude, scene.track.state.latitude) : null }
}

// 추적 위성의 궤적과 가시 범위를 그립니다.
// 지난 궤적은 흐린 실선, 앞으로의 궤적은 신호색 점선, 가시 범위는 옅게 칠한 원입니다.
function paintTrack(
  context: CanvasRenderingContext2D,
  path: ReturnType<typeof geoPath>,
  track: NonNullable<MapScene['track']>,
  palette: MapPalette,
): void {
  // 지난 궤적
  context.beginPath()
  path(track.past)
  context.strokeStyle = palette.ink
  // globalAlpha: 이후 그리는 것의 투명도. 쓰고 나면 1로 되돌려 다른 그림에 영향을 주지 않게 합니다.
  context.globalAlpha = 0.4
  context.lineWidth = 1
  context.setLineDash([])
  context.stroke()
  context.globalAlpha = 1

  // 앞으로의 궤적(6px 선, 4px 틈의 점선)
  context.beginPath()
  path(track.future)
  context.strokeStyle = palette.signal
  context.lineWidth = 1.5
  context.setLineDash([6, 4])
  context.stroke()
  context.setLineDash([])

  // 가시 범위: 위성 바로 아래 지점을 중심으로, 고도에 따라 넓어지는 원
  context.beginPath()
  path(geoCircle().center([track.state.longitude, track.state.latitude]).radius(footprintRadiusDeg(track.state.altitudeKm))())
  context.fillStyle = palette.signal
  context.globalAlpha = 0.14
  context.fill()
  context.globalAlpha = 1
  context.strokeStyle = palette.signal
  context.lineWidth = 1
  context.stroke()
}
