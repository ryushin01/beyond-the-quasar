// 하늘(천체) 엔티티의 공개 창구입니다.
// 해·달·행성 위치, 달 위상, 오늘 밤 요약, 하늘 지도 투영
export {
  altitudeCurve,
  bodyPosition,
  equatorialToHorizontal,
  localSiderealHours,
  moonInfo,
  nightBrief,
  PLANETS,
  projectHorizontal,
  subsolarPoint,
  type HorizontalPosition,
  type NightBrief,
  type SkyBodyName,
} from './lib/sky'
// 일식·월식 계산과 접안렌즈 화면
export {
  eclipseWindow,
  eyepieceScene,
  isEclipseId,
  type EclipseId,
  type EclipseVisibility,
  type EclipseWindow,
  type EyepieceDisk,
  type EyepieceScene,
} from './lib/eclipse'
// 다가오는 천문 현상
export { daysUntil, upcomingSkyEvents, type SkyEvent, type SkyEventId } from './lib/events'
// 화각 계산(초점거리·센서 크기 → 사진에 담기는 하늘의 범위)
export {
  clampTo,
  fieldOfView,
  FOCAL_RANGE,
  formatAngle,
  framing,
  SENSOR_FORMATS,
  SENSOR_RANGE,
  type FieldOfView,
  type Framing,
  type FramingVerdict,
  type SensorFormatId,
} from './lib/fov'
// 별자리선 데이터
export { CONSTELLATIONS, type Constellation, type SkyPoint } from './model/constellations'
// 관측 대상과 밝은 별 데이터
export { BRIGHT_STARS, TARGETS, type DeepSkyTarget, type TargetKind } from './model/targets'
