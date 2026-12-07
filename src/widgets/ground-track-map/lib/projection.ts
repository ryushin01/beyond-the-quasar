// geoNaturalEarth1: 세계 지도에 흔히 쓰는 타원형 평면 투영. geoOrthographic: 우주에서 본 지구본 모양(정사영)
import { geoNaturalEarth1, geoOrthographic, type GeoProjection } from 'd3-geo'

// 지도 모양: 평면 / 지구본
export type MapMode = 'flat' | 'globe'

// 지도 영역의 크기(px)
export interface MapSize {
  width: number
  height: number
}

// 지구본이 바라보는 방향: 경도(lambda)와 위도(phi) 회전(도)
export interface MapRotation {
  lambda: number
  phi: number
}

// 확대 배율(k)과 이동(x, y). d3-zoom의 ZoomTransform과 같은 모양입니다.
export interface MapTransform {
  k: number
  x: number
  y: number
}

// 지금 모양·크기·확대·회전에 맞는 투영(좌표 변환기)을 만듭니다.
// 평면 지도는 화면에 맞춘 뒤 확대·이동하고, 지구본은 회전한 정사영에 확대만 더합니다.
export function buildProjection(mode: MapMode, size: MapSize, transform: MapTransform, rotation: MapRotation): GeoProjection {
  const { width, height } = size
  if (mode === 'globe') {
    // 지구본 반지름: 짧은 변의 절반에서 여백 12px을 빼고 확대 배율을 곱합니다.
    const radius = (Math.min(width, height) / 2 - 12) * transform.k
    return (
      geoOrthographic()
        // 화면 가운데에
        .translate([width / 2, height / 2])
        .scale(radius)
        .rotate([rotation.lambda, rotation.phi, 0])
        // 보이는 반구(90°)만 그리고 뒤쪽은 잘라 냅니다.
        .clipAngle(90)
    )
  }
  // 평면 지도: 사방 8px 여백을 두고 화면에 꽉 차게 맞춥니다.
  const base = geoNaturalEarth1().fitExtent(
    [
      [8, 8],
      [width - 8, height - 8],
    ],
    { type: 'Sphere' },
  )
  // 맞춘 상태의 중심 위치
  const [tx, ty] = base.translate()
  // 확대 배율을 곱하고 끈 만큼 옮깁니다(d3-zoom의 변환식과 같은 계산).
  return base.scale(base.scale() * transform.k).translate([tx * transform.k + transform.x, ty * transform.k + transform.y])
}

// 위성이 가운데 오도록 지구본을 돌릴 목표 회전을 구합니다.
export function rotationToward(current: MapRotation, longitude: number, latitude: number): MapRotation {
  const lambda = -longitude
  // 지금 각도에서 목표까지의 차이를 −180~180으로 맞춥니다. 그래야 먼 쪽이 아니라 가까운 쪽으로 돕니다.
  const delta = ((lambda - current.lambda + 540) % 360) - 180
  // 위도는 0.7배만 기울여, 극지방 위성을 볼 때도 지구가 너무 눕지 않게 합니다.
  return { lambda: current.lambda + delta, phi: -latitude * 0.7 }
}

// 지구본을 끈 만큼(dx, dy px) 돌립니다. 확대할수록(k가 클수록) 덜 돌고, 위도는 ±85°에서 멈춥니다.
export function dragRotation(current: MapRotation, dx: number, dy: number, k: number): MapRotation {
  return {
    lambda: current.lambda + (dx * 0.3) / k,
    phi: Math.max(-85, Math.min(85, current.phi - (dy * 0.3) / k)),
  }
}

// 화면 좌표 (x, y)에서 radius px 안에 있는 점들 가운데 가장 가까운 것을 찾습니다. 없으면 null
// <T extends { x; y }>: x, y만 있으면 어떤 모양의 점이든 받습니다.
export function nearestPoint<T extends { x: number; y: number }>(points: readonly T[], x: number, y: number, radius = 14): T | null {
  let best: T | null = null
  // "지금까지의 가장 가까운 거리". 반경에서 시작하므로 반경 밖의 점은 뽑히지 않습니다.
  let bestDistance = radius
  for (const point of points) {
    const distance = Math.hypot(point.x - x, point.y - y)
    if (distance < bestDistance) {
      best = point
      bestDistance = distance
    }
  }
  return best
}
