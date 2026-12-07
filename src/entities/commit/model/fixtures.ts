// 테스트와 스토리에서 쓰는 견본 자료입니다. 실제 스냅샷 대신 써서, 언제 돌려도 같은 결과가 나오게 합니다.
import type { RepoSystem } from './types'

// 견본 저장소 둘: 가지가 있는 것과 본선만 있는 것
// 커밋 한 줄은 [시각(초), 종류 번호, 줄 번호, 병합 여부, 제목] (종류 번호: 0 기능, 1 수정, 4 문서, 10 병합, 11 그 밖)
export const COMMIT_FIXTURES: RepoSystem[] = [
  {
    name: 'orbit-console',
    description: 'Sample repository with merged branches',
    createdAt: '2026-11-01T00:00:00Z',
    pushedAt: '2026-11-06T00:00:00Z',
    truncated: false,
    // 가지 둘: 병합 커밋이 각각 4번째, 7번째 줄
    branches: [
      ['feat/ground-track', 7],
      ['fix/pass-time', 4],
    ],
    commits: [
      [1_793_491_200, 11, 0, 0, 'first commit'],
      [1_793_577_600, 0, 0, 0, 'feat: orbit console'],
      [1_793_620_800, 1, 2, 0, 'fix: pass start time'],
      [1_793_664_000, 4, 2, 0, 'docs: pass prediction'],
      [1_793_707_200, 10, 0, 1, "Merge branch 'fix/pass-time'"],
      [1_793_750_400, 0, 1, 0, 'feat: ground track map'],
      [1_793_793_600, 1, 1, 0, 'fix: map resize'],
      [1_793_836_800, 10, 0, 1, 'Merge pull request #2 from sample/feat/ground-track'],
    ],
  },
  {
    name: 'sky-notes',
    description: '',
    createdAt: '2026-11-10T00:00:00Z',
    pushedAt: '2026-11-12T00:00:00Z',
    truncated: true,
    branches: [],
    commits: [
      [1_794_268_800, 0, 0, 0, 'feat: observation log'],
      [1_794_355_200, 1, 0, 0, 'fix: empty note'],
      [1_794_441_600, 7, 0, 0, 'chore: dependencies'],
    ],
  },
]
