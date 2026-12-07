// 위성 엔티티의 공개 창구입니다. 다른 층(features·widgets·pages)은 이 파일에서만 가져옵니다.
// 스냅샷을 받아 위성 목록으로 만드는 컴포저블
export { useSatelliteCatalog } from './model/catalog'
// 관제 화면에서 추적 중인 위성
export { useTracking } from './model/tracking'
// 관심 위성 목록
export { useWatchlist } from './model/watchlist'
// 분류·임무·궤도의 허용 목록과 타입
export { CATEGORIES, MISSIONS, ORBITS } from './model/types'
export type { Category, LookAngle, Mission, OrbitClass, Pass, Satellite, SatelliteState, SkyTrackPoint, Snapshot } from './model/types'
// 목록 거르기와 개수 세기
export { countBy, EMPTY_FILTER, filterSatellites, type SatelliteFilter } from './lib/filter'
// 궤도 계산(위치, 방위·고도각, 통과 예측, 3D 좌표 등)
export {
  earthRotation,
  footprintRadiusDeg,
  groundTrack,
  orbitPath,
  scenePosition,
  type ScenePoint,
  lookAngleAt,
  orbitalPeriodMin,
  predictPasses,
  separationKm,
  skyTrack,
  stateAt,
  toSatrec,
} from './lib/orbit'
// 여러 위성의 통과 일정표
export { buildPassSchedule, type PassScheduleRow } from './lib/schedule'
// 오래 걸리는 계산을 웹 워커에 맡기는 컴포저블과 그 일감들
export { useOrbitJob } from './model/useOrbitJob'
export { nearestJob, passesJob, scheduleJob, skyTracksJob, toSite, toTle, type OrbitJob, type SkyTrackRow } from './lib/jobs'
// 맨눈 관측 가능 여부와 밝기(겉보기 등급) 어림
export {
  apparentMagnitude,
  isSunlit,
  isVisiblePass,
  NAKED_EYE_LIMIT,
  passBrightness,
  standardMagnitude,
  sunAltitude,
  type MagnitudeSource,
  type PassBrightness,
} from './lib/visibility'
// 표시용 컴포넌트
export { default as SatelliteTags } from './ui/SatelliteTags.vue'
export { default as SatelliteGlyph } from './ui/SatelliteGlyph.vue'
export { default as SatellitePlate } from './ui/SatellitePlate.vue'
export { default as SatelliteWireframe } from './ui/SatelliteWireframe.vue'
export { default as StaleSnapshotNotice } from './ui/StaleSnapshotNotice.vue'
// 스토리·테스트용 가상 위성
export { AEHF_FIXTURE, FIXTURES, ISS_FIXTURE } from './model/fixtures'
