// 도 ↔ 라디안 변환에 곱하는 값
const RAD = Math.PI / 180
const DEG = 180 / Math.PI

// 지평 좌표: 고도(지평선 0° → 천정 90°)와 방위각(북 0° → 동 90°)
export interface AltAz {
  altitude: number
  azimuth: number
}

// 하늘을 보는 "창": 캔버스 크기와 바라보는 방향
export interface ViewFrame {
  width: number
  height: number
  // 화면 중심이 바라보는 방위(도)
  heading: number
}

// 화면 중심이 바라보는 고도(도). 지평선이 화면 아래쪽에 걸리도록 위를 올려다봅니다.
const VIEW_ALTITUDE = 40
// 화면에 담을 시야의 절반(도): 가로로 넓은 화면과 세로로 긴 화면의 기준
const HALF_FOV_WIDE = 84
const HALF_FOV_TALL = 56
// 시야 중심을 화면 높이의 42% 지점에 둡니다(가운데보다 조금 위). 그래야 지평선이 화면 안에 들어옵니다.
const CENTER_Y_RATIO = 0.42

// 방위각을 0~360° 사이로 맞춥니다(음수나 360 이상도 받아 줌).
export const normalizeAzimuth = (azimuth: number): number => ((azimuth % 360) + 360) % 360

// 적도 좌표(적경: 시, 적위: 도)를 지평 좌표로 바꿉니다.
// 별 수백 개를 한 번에 계산하기 위한 근사식이라 세차와 대기 굴절은 뺐습니다(지평선 근처에서 1° 안쪽의 차이).
// siderealHours는 지방 항성시(지금 머리 위에 온 적경), latitude는 관측지 위도입니다.
export function toAltAz(ra: number, dec: number, siderealHours: number, latitude: number): AltAz {
  // 시간각: 그 별이 남중(가장 높이 뜸)한 뒤 얼마나 지났는지. 1시간 = 15°
  const hourAngle = (siderealHours - ra) * 15 * RAD
  const declination = dec * RAD
  const phi = latitude * RAD
  // 구면 삼각법 공식으로 고도와 방위각을 구합니다.
  const altitude = Math.asin(Math.sin(phi) * Math.sin(declination) + Math.cos(phi) * Math.cos(declination) * Math.cos(hourAngle))
  const azimuth = Math.atan2(
    -Math.sin(hourAngle) * Math.cos(declination),
    Math.cos(phi) * Math.sin(declination) - Math.sin(phi) * Math.cos(declination) * Math.cos(hourAngle),
  )
  return { altitude: altitude * DEG, azimuth: normalizeAzimuth(azimuth * DEG) }
}

// [성능] 눈금은 화면 크기만으로 정해지는데, 한 프레임에 별 천여 개를 투영하며 매번 불립니다.
// 마지막으로 계산한 크기와 결과를 기억해, 크기가 같으면 삼각함수 계산을 건너뜁니다.
let scaleCache = { width: -1, height: -1, scale: 0 }

// 하늘의 각도를 화면 픽셀로 바꾸는 배율(1라디안당 픽셀 수)을 구합니다.
// 가로 기준과 세로 기준 중 큰 쪽을 써서, 어느 쪽으로든 정해 둔 시야보다 좁게 보이지 않게 합니다.
export function viewScale(width: number, height: number): number {
  if (scaleCache.width !== width || scaleCache.height !== height) {
    const wide = width / 2 / (2 * Math.tan((HALF_FOV_WIDE * RAD) / 2))
    const tall = height / 2 / (2 * Math.tan((HALF_FOV_TALL * RAD) / 2))
    scaleCache = { width, height, scale: Math.max(wide, tall) }
  }
  return scaleCache.scale
}

// 하늘의 한 점을 화면 좌표로 바꿉니다(구 안쪽에서 올려다본 스테레오 투영).
// 시야 뒤쪽에 있어 그릴 수 없으면 null을 돌려줍니다.
export function projectToView(position: AltAz, frame: ViewFrame): { x: number; y: number } | null {
  const altitude = position.altitude * RAD
  // 바라보는 방위에서 좌우로 얼마나 떨어졌는지
  const delta = (position.azimuth - frame.heading) * RAD
  const center = VIEW_ALTITUDE * RAD
  // 시야 중심과 이 점 사이 각도의 코사인(1이면 정중앙, −1이면 정반대)
  const cosC = Math.sin(center) * Math.sin(altitude) + Math.cos(center) * Math.cos(altitude) * Math.cos(delta)
  // 뒤쪽으로 많이 넘어간 점은 투영하면 한없이 멀어지므로 버립니다.
  if (cosC < -0.2) return null
  // 스테레오 투영의 확대율: 중심에서 멀수록 커집니다.
  const k = 2 / (1 + cosC)
  const scale = viewScale(frame.width, frame.height)
  return {
    x: frame.width / 2 + scale * k * Math.cos(altitude) * Math.sin(delta),
    // 화면 y는 아래로 커지므로 뺍니다.
    y:
      frame.height * CENTER_Y_RATIO -
      scale * k * (Math.cos(center) * Math.sin(altitude) - Math.sin(center) * Math.cos(altitude) * Math.cos(delta)),
  }
}

// 지평선 위의 점이 가장 많이 모인 방위를 찾습니다. 첫 화면이 텅 빈 하늘을 보지 않게 하려는 것입니다.
export function busiestHeading(points: readonly AltAz[], sectors = 12): number {
  // 360°를 12칸(30°씩)으로 나눠 칸마다 점을 셉니다.
  const counts = Array.from({ length: sectors }, () => 0)
  const size = 360 / sectors
  for (const point of points) {
    // 지평선 가까이(12° 미만) 있는 점은 잘 보이지 않아 세지 않습니다.
    if (point.altitude < 12) continue
    counts[Math.floor(normalizeAzimuth(point.azimuth) / size) % sectors]! += 1
  }
  // 가장 많은 칸의 순번
  const best = counts.reduce((top, count, index) => (count > counts[top]! ? index : top), 0)
  // 그 칸의 가운데 방위
  return best * size + size / 2
}

// 동서남북
export type Compass = 'north' | 'east' | 'south' | 'west'

// 방위각에 가장 가까운 동서남북을 돌려줍니다.
export function compassOf(azimuth: number): Compass {
  const names: Compass[] = ['north', 'east', 'south', 'west']
  return names[Math.round(normalizeAzimuth(azimuth) / 90) % 4]!
}

// 배경에 흩뿌릴 별을 만듭니다. 실제 별이 아니라 밤하늘의 밀도를 보여 주는 장식입니다.
// Math.random 대신 씨앗(seed)이 고정된 난수를 써서, 언제 그려도 같은 자리에 같은 별이 나옵니다(테스트·시각 회귀에 필요).
export function createFieldStars(count: number): { ra: number; dec: number; size: number; phase: number }[] {
  let seed = 271_828
  // 선형 합동 생성기(Park–Miller): 앞 값에 상수를 곱하고 나머지를 취해 다음 값을 만드는 간단한 난수
  const random = (): number => {
    seed = (seed * 16_807) % 2_147_483_647
    return seed / 2_147_483_647
  }
  return Array.from({ length: count }, () => ({
    ra: random() * 24,
    // asin을 쓰면 구 표면에 고르게 퍼집니다(위도를 그냥 고르면 극 근처에 몰림).
    dec: Math.asin(random() * 2 - 1) * DEG,
    // 난수 둘을 곱해 작은 별이 많고 큰 별은 드물게 합니다.
    size: 0.4 + random() * random() * 1.1,
    // 반짝임이 저마다 다른 박자로 시작하게 하는 값
    phase: random() * Math.PI * 2,
  }))
}
