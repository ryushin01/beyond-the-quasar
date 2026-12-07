// 위성 분류의 허용 목록입니다. as const로 고정해 두면 아래처럼 타입을 뽑아낼 수 있고, 외부 입력 검사에도 그대로 씁니다.
export const CATEGORIES = ['military', 'navigation', 'earth-observation', 'weather', 'communications', 'science', 'crewed'] as const
// 'military' | 'navigation' | … 중 하나
export type Category = (typeof CATEGORIES)[number]

// 임무의 허용 목록
export const MISSIONS = [
  // 군 통신
  'milsatcom',
  // 미사일 경보
  'missile-warning',
  // 정보·감시·정찰
  'isr',
  // 우주 상황 인식
  'ssa',
  // 위치·항법·시각
  'pnt',
  // 기상
  'weather',
  // 지구 관측(영상)
  'imaging',
  // 민간 통신
  'satcom',
  // 과학
  'science',
  // 유인
  'crewed',
  // 공개 자료로는 알 수 없음
  'unspecified',
] as const
export type Mission = (typeof MISSIONS)[number]

// 궤도 종류: 저궤도·중궤도·정지궤도·고타원 궤도
export const ORBITS = ['LEO', 'MEO', 'GEO', 'HEO'] as const
export type OrbitClass = (typeof ORBITS)[number]

// 스냅샷 파일(public/data/tle-snapshot.json)에 들어 있는 위성 한 줄의 모양
export interface SatelliteRecord {
  // NORAD 카탈로그 번호(위성마다 고유)
  noradId: number
  name: string
  // TLE(궤도 요소) 1행과 2행
  line1: string
  line2: string
  category: Category
  mission: Mission
  // 군·민 겸용 여부
  dualUse: boolean
  // 국제 식별 번호(예: 1998-067A)
  objectId: string | null
  // 운영 주체(국가·기구 코드)
  owner: string | null
  launchDate: string | null
  launchSite: string | null
  // 운용 상태 코드
  opsStatus: string | null
  // 원지점·근지점 고도(km)
  apogeeKm: number | null
  perigeeKm: number | null
  // 주기(분)
  periodMin: number | null
  // 궤도 경사각(도)
  inclinationDeg: number | null
  // 레이더 반사 면적(m²)
  rcsM2: number | null
}

// 스냅샷 파일 전체의 모양
export interface Snapshot {
  // 받은 시각(ISO 글자)
  fetchedAt: string
  // 출처
  source: string
  satellites: SatelliteRecord[]
}

// 앱 안에서 쓰는 위성: 스냅샷 한 줄에 "계산해서 붙인 값"을 더한 것
export interface Satellite extends SatelliteRecord {
  // TLE로 나눈 궤도 종류
  orbit: OrbitClass
  // TLE를 잰 시각
  epoch: Date
}

// 어떤 순간의 위성 상태
export interface SatelliteState {
  latitude: number
  longitude: number
  altitudeKm: number
  speedKmS: number
}

// 관측지에서 올려다본 방향
export interface LookAngle {
  // 방위각(도, 북 0 → 동 90)
  azimuth: number
  // 고도각(도, 지평선 0 → 천정 90)
  elevation: number
  // 거리(km)
  rangeKm: number
}

// 하늘에서 위성이 지나가는 길의 한 점
export interface SkyTrackPoint {
  // 시각(밀리초)
  time: number
  // 방위각·고도각(도)
  azimuth: number
  elevation: number
}

// 관측지 상공 통과 한 번
export interface Pass {
  // 나타나는 시각(Acquisition of Signal)
  aos: Date
  // 사라지는 시각(Loss of Signal)
  los: Date
  // 가장 높이 뜬 고도각과 그 시각
  maxElevation: number
  maxAt: Date
  // 나타날 때·사라질 때의 방위각
  aosAzimuth: number
  losAzimuth: number
}
