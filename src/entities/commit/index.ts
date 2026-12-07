// 커밋(저장소 기록) 엔티티의 공개 창구입니다. 바깥에서는 이 파일로만 가져옵니다(FSD 규칙).
export {
  galaxyPosition,
  layoutSystem,
  summarizeGalaxy,
  summarizeSystem,
  SYSTEM_RADIUS,
  type SystemLayout,
  type SystemStats,
  type Vec3,
} from './lib/layout'
export { COMMIT_FIXTURES } from './model/fixtures'
export { fetchCommitsSnapshot, parseSystems, useCommitGalaxy } from './model/snapshot'
export {
  COMMIT_GROUPS,
  COMMIT_KINDS,
  groupOf,
  type BranchRow,
  type CommitGroup,
  type CommitKind,
  type CommitRow,
  type CommitsSnapshot,
  type RepoSystem,
} from './model/types'
