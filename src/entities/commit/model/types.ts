// 커밋 은하수의 자료 형태입니다. 스냅샷(public/data/commits-snapshot.json)은 scripts/fetch-commits.mjs가 만듭니다.

// 커밋 종류. 스냅샷에는 이 목록에서의 순서(번호)만 적혀 있습니다.
// [주의] 순서를 바꾸면 scripts/fetch-commits.mjs의 COMMIT_KINDS도 함께 바꿔야 합니다(테스트가 두 목록이 같은지 확인).
export const COMMIT_KINDS = ['feat', 'fix', 'refactor', 'perf', 'docs', 'test', 'style', 'chore', 'ci', 'build', 'merge', 'other'] as const
export type CommitKind = (typeof COMMIT_KINDS)[number]

// 화면에서 색으로 나누는 네 묶음: 기능, 수정, 병합, 그 밖(문서·정리·검사 등)
export const COMMIT_GROUPS = ['feat', 'fix', 'merge', 'other'] as const
export type CommitGroup = (typeof COMMIT_GROUPS)[number]

// 커밋 한 줄: [시각(Unix 초), 종류 번호, 줄 번호(0 본선·1부터 가지), 병합 여부(0·1), 제목]
// 객체 대신 배열(튜플)로 둔 것은 스냅샷 파일을 작게 하려는 것입니다.
export type CommitRow = readonly [time: number, kind: number, lane: number, merge: number, subject: string]

// 가지 한 줄: [가지 이름, 그 가지를 합친 병합 커밋이 commits의 몇 번째인지(모르면 -1)]
// 줄 번호 n의 가지가 branches[n - 1]입니다.
export type BranchRow = readonly [name: string, mergeIndex: number]

// 저장소 하나 = 행성계 하나
export interface RepoSystem {
  name: string
  description: string
  // 저장소를 만든 날과 마지막으로 올린 날(ISO 글자)
  createdAt: string
  pushedAt: string
  // 받은 커밋이 한도(최근 300개)에 닿아 더 오래된 커밋이 잘렸는지
  truncated: boolean
  branches: BranchRow[]
  // 오래된 것부터
  commits: CommitRow[]
}

// 스냅샷 전체
export interface CommitsSnapshot {
  fetchedAt: string
  source: string
  owner: string
  systems: RepoSystem[]
}

// 종류 번호 → 화면의 색 묶음
export function groupOf(kind: number): CommitGroup {
  const name = COMMIT_KINDS[kind]
  return name === 'feat' || name === 'fix' || name === 'merge' ? name : 'other'
}
