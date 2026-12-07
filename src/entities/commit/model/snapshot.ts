// 커밋 스냅샷을 읽는 곳입니다. 실행 중에 GitHub를 부르지 않고, 저장소에 들어 있는 정적 파일만 받습니다(오프라인에서도 뜸).
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { getJson } from '@/shared/api'
import { HOUR_MS } from '@/shared/lib'

import { COMMIT_KINDS, type BranchRow, type CommitRow, type CommitsSnapshot, type RepoSystem } from './types'

// 커밋 한 줄이 약속한 모양인지: [숫자, 종류 번호, 0 이상의 정수, 0·1, 글자]
const isCommitRow = (value: unknown): value is CommitRow =>
  Array.isArray(value) &&
  value.length === 5 &&
  Number.isFinite(value[0]) &&
  Number.isInteger(value[1]) &&
  value[1] >= 0 &&
  value[1] < COMMIT_KINDS.length &&
  Number.isInteger(value[2]) &&
  value[2] >= 0 &&
  (value[3] === 0 || value[3] === 1) &&
  typeof value[4] === 'string'

// 값이 일반 객체인지(null·배열이 아님). 통과하면 키로 값을 꺼낼 수 있는 타입으로 좁혀집니다.
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

// 가지 한 줄이 약속한 모양인지: [글자, 정수]
const isBranchRow = (value: unknown): value is BranchRow =>
  Array.isArray(value) && value.length === 2 && typeof value[0] === 'string' && Number.isInteger(value[1])

// 받은 값에서 쓸 수 있는 저장소만 골라 모양을 맞춥니다. 외부에서 온 자료는 믿지 않고 하나씩 확인합니다.
// 깨진 줄은 그 줄만 버리고, 가지 줄이 하나라도 깨졌으면(줄 번호가 어긋나므로) 그 저장소는 본선 하나로 봅니다.
export function parseSystems(value: unknown): RepoSystem[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item: unknown): RepoSystem[] => {
    if (!isRecord(item) || typeof item.name !== 'string' || !Array.isArray(item.commits)) return []
    const raw = item
    const branches: BranchRow[] = Array.isArray(raw.branches) && raw.branches.every(isBranchRow) ? raw.branches.filter(isBranchRow) : []
    const commits = item.commits
      .filter(isCommitRow)
      // 가지 정보를 버렸거나 없는 줄 번호를 가리키면 본선(0)으로 돌립니다.
      .map((row): CommitRow => (row[2] <= branches.length ? row : [row[0], row[1], 0, row[3], row[4]]))
    return [
      {
        name: item.name,
        description: typeof raw.description === 'string' ? raw.description : '',
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : '',
        pushedAt: typeof raw.pushedAt === 'string' ? raw.pushedAt : '',
        truncated: raw.truncated === true,
        branches,
        commits,
      },
    ]
  })
}

// 스냅샷 파일을 받아 검사합니다. signal은 화면을 떠났을 때 요청을 멈추게 하는 신호입니다(Vue Query가 넘겨 줌).
export async function fetchCommitsSnapshot({ signal }: { signal?: AbortSignal } = {}): Promise<CommitsSnapshot> {
  const body = await getJson<{ fetchedAt?: unknown; source?: unknown; owner?: unknown; systems?: unknown }>(
    `${import.meta.env.BASE_URL}data/commits-snapshot.json`,
    { signal },
  )
  const systems = parseSystems(body.systems)
  // 쓸 수 있는 저장소가 하나도 없으면 오류로 알려, 화면이 빈 은하 대신 안내를 보이게 합니다.
  if (systems.length === 0) throw new Error('Commits snapshot has no systems')
  return {
    fetchedAt: String(body.fetchedAt ?? ''),
    source: String(body.source ?? ''),
    owner: String(body.owner ?? ''),
    systems,
  }
}

// 커밋 은하수 자료를 쓰는 조립 함수(composable)
export function useCommitGalaxy() {
  const query = useQuery({
    queryKey: ['commits-snapshot'],
    queryFn: fetchCommitsSnapshot,
    // 정적 파일이라 자주 다시 받을 까닭이 없습니다.
    staleTime: 6 * HOUR_MS,
  })
  const systems = computed<RepoSystem[]>(() => query.data.value?.systems ?? [])
  const owner = computed(() => query.data.value?.owner ?? '')
  // 받은 날짜(읽지 못하면 null)
  const fetchedAt = computed(() => {
    const date = new Date(query.data.value?.fetchedAt ?? '')
    return Number.isNaN(date.getTime()) ? null : date
  })
  return { systems, owner, fetchedAt, isPending: query.isPending, isError: query.isLoadingError, refetch: query.refetch }
}
