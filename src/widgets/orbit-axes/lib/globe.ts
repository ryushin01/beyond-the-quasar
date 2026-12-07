// 도 → 라디안으로 바꿀 때 곱하는 값
const DEG = Math.PI / 180

// 지구본이 바라보는 중심 지점(경도·위도)
export interface ViewCenter {
  longitude: number
  latitude: number
}

// 지구본 위의 한 점을 화면에 비춘 좌표
export interface GlobePoint {
  // 지구 반지름을 1로 둔 화면 좌표. y는 위쪽이 양수입니다.
  x: number
  y: number
  // 깊이: 양수면 보이는 반구(앞쪽)이고, 1에 가까울수록 화면 중심입니다. 0 이하면 뒤쪽이라 그리지 않습니다.
  z: number
}

// 경도·위도를 정사영(멀리서 본 구) 지구본의 좌표로 바꿉니다.
// 구면 위의 점을 "보는 방향"에 맞춰 돌린 뒤 깊이를 버리는 삼각함수 공식입니다.
export function projectToView(longitude: number, latitude: number, view: ViewCenter): GlobePoint {
  const lat = latitude * DEG
  const lat0 = view.latitude * DEG
  // 보는 중심에서 경도가 얼마나 떨어져 있는지
  const dLon = (longitude - view.longitude) * DEG
  return {
    x: Math.cos(lat) * Math.sin(dLon),
    y: Math.cos(lat0) * Math.sin(lat) - Math.sin(lat0) * Math.cos(lat) * Math.cos(dLon),
    z: Math.sin(lat0) * Math.sin(lat) + Math.cos(lat0) * Math.cos(lat) * Math.cos(dLon),
  }
}

// 육지 위의 점들을 고릅니다(대륙을 점묘로 그리기 위해).
// isLand: 그 경도·위도가 육지인지 알려 주는 함수, stepDeg: 점 사이 간격(도)
export function landDots(isLand: (longitude: number, latitude: number) => boolean, stepDeg = 2): [number, number][] {
  const dots: [number, number][] = []
  for (let latitude = -88; latitude <= 88; latitude += stepDeg) {
    // 고위도일수록 경도 1°의 실제 거리가 짧아집니다(cos 위도). 그만큼 경도 간격을 넓혀야 점이 고르게 퍼집니다.
    // 극 근처에서 0으로 나누지 않게 0.1로 받칩니다.
    const lonStep = stepDeg / Math.max(0.1, Math.cos(latitude * DEG))
    for (let longitude = -180; longitude < 180; longitude += lonStep) {
      if (isLand(longitude, latitude)) dots.push([longitude, latitude])
    }
  }
  return dots
}
