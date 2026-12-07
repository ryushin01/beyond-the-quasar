// layout 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 커밋 은하수의 자리 계산: 저장소가 나선팔에 놓이는지, 본선이 나선을 이루고 가지가 본선에서 솟았다 돌아오는지, 요약 숫자가 맞는지 확인합니다.

import { describe, expect, it } from 'vitest'

import type { CommitRow, RepoSystem } from '../model/types'
import { galaxyPosition, layoutSystem, summarizeGalaxy, summarizeSystem, SYSTEM_RADIUS } from './layout'

// 종류 번호: 0 기능, 1 수정, 4 문서, 10 병합
const row = (time: number, kind: number, lane: number, merge = 0): CommitRow => [time, kind, lane, merge, `commit ${time}`]

// 본선 4개 + 가지 하나(커밋 2개)가 세 번째 본선 커밋 뒤에서 갈라져 병합 커밋(순서 5)으로 합쳐지는 저장소
const system: RepoSystem = {
  name: 'sample',
  description: '',
  createdAt: '2026-11-01T00:00:00Z',
  pushedAt: '2026-11-08T00:00:00Z',
  truncated: false,
  branches: [['feat/sky', 5]],
  commits: [row(100, 0, 0), row(200, 1, 0), row(300, 4, 0), row(400, 0, 1), row(500, 1, 1), row(600, 10, 0, 1)],
}

const distance = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!)

describe('galaxyPosition', () => {
  it('먼저 만든 저장소가 가운데, 나중 것이 바깥에 놓인다', () => {
    const radius = (index: number) => Math.hypot(galaxyPosition(index, 25)[0], galaxyPosition(index, 25)[2])
    expect(radius(0)).toBeCloseTo(9, 6)
    expect(radius(24)).toBeCloseTo(44, 6)
    expect(radius(12)).toBeGreaterThan(radius(2))
  })

  it('이웃한 번호는 서로 반대편 팔에 놓여 겹치지 않는다', () => {
    const positions = Array.from({ length: 25 }, (_, index) => galaxyPosition(index, 25))
    const nearest = Math.min(...positions.flatMap((a, i) => positions.slice(i + 1).map((b) => distance(a, b))))
    // 행성계 지름보다 멀리 떨어져 있어야 합니다.
    expect(nearest).toBeGreaterThan(SYSTEM_RADIUS * 2)
  })

  it('저장소가 하나뿐이어도 자리를 정하고, 같은 입력이면 같은 자리다', () => {
    expect(galaxyPosition(0, 1).every(Number.isFinite)).toBe(true)
    expect(galaxyPosition(3, 10)).toEqual(galaxyPosition(3, 10))
  })
})

describe('layoutSystem', () => {
  const layout = layoutSystem(system)

  it('본선 커밋은 원반 위(y = 0)에서 오래된 것이 안쪽, 최신이 바깥이다', () => {
    const main = [0, 1, 2, 5].map((index) => layout.positions[index]!)
    expect(main.every((position) => position[1] === 0)).toBe(true)
    const radii = main.map((position) => Math.hypot(position[0], position[2]))
    expect(radii).toEqual([...radii].sort((a, b) => a - b))
    expect(radii.at(-1)).toBeCloseTo(SYSTEM_RADIUS, 6)
    expect(layout.mainline).toHaveLength(4)
  })

  it('가지 커밋은 본선에서 솟아오르고, 가지 선은 갈라진 곳에서 시작해 병합 커밋에서 끝난다', () => {
    expect(layout.positions[3]![1]).toBeGreaterThan(0)
    expect(layout.positions[4]![1]).toBeGreaterThan(0)
    expect(layout.arcs).toHaveLength(1)
    const arc = layout.arcs[0]!
    expect(arc).toHaveLength(4)
    // 갈라진 곳은 가지의 첫 커밋보다 앞선 마지막 본선 커밋(순서 2), 합쳐진 곳은 병합 커밋(순서 5)
    expect(arc[0]).toEqual(layout.positions[2])
    expect(arc.at(-1)).toEqual(layout.positions[5])
  })

  it('가지마다 위·아래를 번갈아 솟는다', () => {
    const two: RepoSystem = {
      ...system,
      branches: [
        ['a', 3],
        ['b', 5],
      ],
      commits: [row(100, 0, 0), row(200, 0, 2), row(250, 0, 0), row(300, 10, 0, 1), row(400, 0, 1), row(500, 10, 0, 1)],
    }
    const result = layoutSystem(two)
    expect(result.positions[4]![1]).toBeGreaterThan(0)
    expect(result.positions[1]![1]).toBeLessThan(0)
  })

  it('병합 커밋의 자리를 모르면(-1) 가지의 마지막 커밋 뒤에 오는 본선 커밋에서 합친다', () => {
    const result = layoutSystem({ ...system, branches: [['feat/sky', -1]] })
    expect(result.arcs[0]!.at(-1)).toEqual(result.positions[5])
  })

  it('커밋이 없거나 본선만 있어도 깨지지 않는다', () => {
    expect(layoutSystem({ ...system, branches: [], commits: [] })).toEqual({ positions: [], mainline: [], arcs: [] })
    const linear = layoutSystem({ ...system, branches: [], commits: [row(1, 0, 0)] })
    expect(linear.positions).toHaveLength(1)
    expect(linear.arcs).toEqual([])
  })
})

describe('요약', () => {
  it('종류를 네 묶음(기능·수정·병합·그 밖)으로 세고 처음과 마지막 시각을 준다', () => {
    const stats = summarizeSystem(system)
    expect(stats).toMatchObject({ commits: 6, branches: 1, groups: { feat: 2, fix: 2, merge: 1, other: 1 } })
    expect(stats.first).toEqual(new Date(100_000))
    expect(stats.last).toEqual(new Date(600_000))
  })

  it('커밋이 없으면 시각은 null이다', () => {
    expect(summarizeSystem({ ...system, commits: [] })).toMatchObject({ commits: 0, first: null, last: null })
  })

  it('은하 전체의 저장소·커밋·가지 수를 더한다', () => {
    expect(summarizeGalaxy([system, system])).toEqual({ systems: 2, commits: 12, branches: 2 })
  })
})
