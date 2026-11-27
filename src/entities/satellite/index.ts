export { useSatelliteCatalog } from './model/catalog'
export { useTracking } from './model/tracking'
export { useWatchlist } from './model/watchlist'
export { CATEGORIES, MISSIONS, ORBITS } from './model/types'
export type { Category, LookAngle, Mission, OrbitClass, Pass, Satellite, SatelliteState, Snapshot } from './model/types'
export { countBy, EMPTY_FILTER, filterSatellites, type SatelliteFilter } from './lib/filter'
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
  stateAt,
  toSatrec,
} from './lib/orbit'
export { buildPassSchedule, type PassScheduleRow } from './lib/schedule'
export { isSunlit, isVisiblePass, sunAltitude } from './lib/visibility'
export { default as SatelliteTags } from './ui/SatelliteTags.vue'
export { default as SatelliteGlyph } from './ui/SatelliteGlyph.vue'
export { default as SatellitePlate } from './ui/SatellitePlate.vue'
export { default as SatelliteWireframe } from './ui/SatelliteWireframe.vue'
export { default as StaleSnapshotNotice } from './ui/StaleSnapshotNotice.vue'
export { AEHF_FIXTURE, FIXTURES, ISS_FIXTURE } from './model/fixtures'
