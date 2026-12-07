// 커밋 은하수의 "자리 계산"입니다. 저장소(행성계)를 은하의 어디에 둘지, 커밋을 행성계 안의 어디에 둘지 정합니다.
// 화면도 three.js도 모르는 순수 함수라, 숫자만으로 단위 테스트합니다. 같은 입력이면 늘 같은 자리가 나옵니다(Math.random을 쓰지 않음).
import { groupOf, type CommitGroup, type RepoSystem } from '../model/types'

// 3차원 좌표 [x, y, z]. y가 위쪽입니다(three.js와 같음).
export type Vec3 = readonly [number, number, number]

// ── 은하: 저장소들의 자리 ─────────────────────────────────────────────
// 나선팔 두 개에 번갈아 놓습니다. 먼저 만든 저장소가 가운데, 나중 것이 바깥입니다.
const GALAXY_INNER = 9
const GALAXY_OUTER = 44
// 가운데에서 바깥까지 가는 동안 팔이 감기는 각(라디안)
const ARM_TWIST = Math.PI * 1.6
// 은하 원반의 두께(위아래로 조금씩 어긋나게)
const DISK_THICKNESS = 1.2

export function galaxyPosition(index: number, count: number): Vec3 {
  // 0(가운데) ~ 1(바깥)
  const t = count > 1 ? index / (count - 1) : 0
  const radius = GALAXY_INNER + (GALAXY_OUTER - GALAXY_INNER) * t
  // 짝수 번째는 첫째 팔, 홀수 번째는 반대편 팔(π만큼 돌림)
  const angle = (index % 2) * Math.PI + t * ARM_TWIST
  // sin에 큰 수를 곱해 "정해진 순서의 들쭉날쭉한 값"을 만듭니다.
  const lift = Math.sin(index * 12.9898) * DISK_THICKNESS
  return [Math.cos(angle) * radius, lift, Math.sin(angle) * radius]
}

// ── 행성계: 커밋들의 자리 ─────────────────────────────────────────────
// 본선(main) 커밋은 별 둘레의 나선 위에 차례로 놓습니다. 오래된 커밋이 안쪽, 최신 커밋이 바깥입니다.
export const SYSTEM_RADIUS = 2.2
const SPIRAL_INNER = 0.45
// 커밋 하나마다 나선이 도는 각(라디안)
const SPIRAL_STEP = 0.42
// 가지가 본선에서 솟아오르는 높이: 기본 + 커밋 수에 비례(너무 길어지지 않게 10개까지만 셈)
const ARC_BASE = 0.25
const ARC_PER_COMMIT = 0.05
const ARC_COUNT_CAP = 10
// 솟는 동안 바깥으로도 조금 밀어, 위에서 봐도 가지가 본선과 겹치지 않게 합니다.
const ARC_OUTWARD = 0.35

export interface SystemLayout {
  // 커밋마다의 자리(행성계 가운데 기준). commits와 같은 순서
  positions: Vec3[]
  // 본선을 잇는 선의 점들
  mainline: Vec3[]
  // 가지마다, 갈라진 곳에서 합쳐진 곳까지 잇는 선의 점들
  arcs: Vec3[][]
}

// 본선의 i번째(전체 count개) 커밋 자리
function spiralPosition(index: number, count: number): Vec3 {
  // 제곱근을 써서 바깥으로 갈수록 반지름이 천천히 늘게 합니다(점들이 고르게 퍼짐).
  const t = count > 1 ? Math.sqrt(index / (count - 1)) : 0
  const radius = SPIRAL_INNER + (SYSTEM_RADIUS - SPIRAL_INNER) * t
  const angle = index * SPIRAL_STEP
  return [Math.cos(angle) * radius, 0, Math.sin(angle) * radius]
}

export function layoutSystem(system: RepoSystem): SystemLayout {
  const { commits, branches } = system
  const ORIGIN: Vec3 = [0, 0, 0]
  const positions: Vec3[] = Array.from({ length: commits.length }, () => ORIGIN)

  // 1) 본선: 줄 번호가 0인 커밋을 나선에 차례로 놓습니다.
  const mainIndexes = commits.flatMap((row, index) => (row[2] === 0 ? [index] : []))
  mainIndexes.forEach((commitIndex, order) => {
    positions[commitIndex] = spiralPosition(order, mainIndexes.length)
  })
  const mainline = mainIndexes.map((index) => positions[index]!)

  // 2) 가지: 줄 번호 순서대로. 안쪽 가지(가지에서 갈라진 가지)는 바깥 가지보다 번호가 커서, 합쳐질 자리가 먼저 정해져 있습니다.
  const arcs: Vec3[][] = []
  branches.forEach(([, mergeIndex], branchOrder) => {
    const lane = branchOrder + 1
    const own = commits.flatMap((row, index) => (row[2] === lane ? [index] : []))
    if (own.length === 0) return
    const first = own[0]!
    const last = own.at(-1)!
    // 갈라진 곳: 가지의 첫 커밋보다 앞선 본선 커밋 가운데 가장 늦은 것(없으면 본선의 처음)
    const forkIndex = mainIndexes.findLast((index) => index < first) ?? mainIndexes[0]
    // 합쳐진 곳: 병합 커밋의 자리. 스냅샷에 없으면 가지의 마지막 커밋 뒤에 오는 본선 커밋
    const joinIndex = commits[mergeIndex] ? mergeIndex : (mainIndexes.find((index) => index > last) ?? mainIndexes.at(-1))
    const fork = forkIndex === undefined ? ORIGIN : positions[forkIndex]!
    const join = joinIndex === undefined ? fork : positions[joinIndex]!
    // 가지마다 위·아래를 번갈아 솟게 해 서로 덜 겹치게 합니다.
    const height = (ARC_BASE + ARC_PER_COMMIT * Math.min(own.length, ARC_COUNT_CAP)) * (lane % 2 === 0 ? -1 : 1)
    const arc: Vec3[] = [fork]
    own.forEach((commitIndex, order) => {
      // 0(갈라진 곳) ~ 1(합쳐진 곳) 사이의 위치
      const u = (order + 1) / (own.length + 1)
      const x = fork[0] + (join[0] - fork[0]) * u
      const y = fork[1] + (join[1] - fork[1]) * u
      const z = fork[2] + (join[2] - fork[2]) * u
      // sin(πu): 양 끝에서 0, 가운데에서 1이 되는 언덕 모양
      const bump = Math.sin(Math.PI * u)
      // 가운데에서 바깥을 향하는 방향(길이 1로 맞춤)
      const length = Math.hypot(x, z) || 1
      const position: Vec3 = [
        x + (x / length) * bump * Math.abs(height) * ARC_OUTWARD,
        y + bump * height,
        z + (z / length) * bump * Math.abs(height) * ARC_OUTWARD,
      ]
      positions[commitIndex] = position
      arc.push(position)
    })
    arc.push(join)
    arcs.push(arc)
  })

  return { positions, mainline, arcs }
}

// ── 요약 숫자 ────────────────────────────────────────────────────────
export interface SystemStats {
  commits: number
  branches: number
  // 색 묶음(기능·수정·병합·그 밖)마다의 커밋 수
  groups: Record<CommitGroup, number>
  // 첫 커밋과 마지막 커밋의 시각(커밋이 없으면 null)
  first: Date | null
  last: Date | null
}

export function summarizeSystem(system: RepoSystem): SystemStats {
  // 묶음마다 0에서 시작하는 표
  const groups: Record<CommitGroup, number> = { feat: 0, fix: 0, merge: 0, other: 0 }
  for (const row of system.commits) groups[groupOf(row[1])] += 1
  const first = system.commits[0]
  const last = system.commits.at(-1)
  return {
    commits: system.commits.length,
    branches: system.branches.length,
    groups,
    first: first ? new Date(first[0] * 1000) : null,
    last: last ? new Date(last[0] * 1000) : null,
  }
}

// 은하 전체의 합계
export function summarizeGalaxy(systems: readonly RepoSystem[]): { systems: number; commits: number; branches: number } {
  return {
    systems: systems.length,
    commits: systems.reduce((sum, system) => sum + system.commits.length, 0),
    branches: systems.reduce((sum, system) => sum + system.branches.length, 0),
  }
}
