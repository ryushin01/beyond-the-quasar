// snapshot 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 커밋 스냅샷 읽기: 깨진 줄을 버리는 검사와, 저장소에 들어 있는 스냅샷 파일·받는 스크립트가 앱과 같은 약속을 쓰는지 확인합니다.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { parseSystems } from './snapshot'
import { COMMIT_KINDS, groupOf } from './types'

const good = {
  name: 'sample',
  description: 'desc',
  createdAt: '2026-11-01T00:00:00Z',
  pushedAt: '2026-11-02T00:00:00Z',
  truncated: false,
  branches: [['feat/x', 2]],
  commits: [
    [100, 0, 0, 0, 'feat: a'],
    [200, 1, 1, 0, 'fix: b'],
    [300, 10, 0, 1, 'Merge'],
  ],
}

describe('parseSystems', () => {
  it('약속한 모양의 저장소를 그대로 읽는다', () => {
    expect(parseSystems([good])).toEqual([good])
  })

  it('배열이 아니거나 이름·커밋이 없는 항목은 버린다', () => {
    expect(parseSystems(null)).toEqual([])
    expect(parseSystems([null, 'x', { name: 'a' }, { commits: [] }])).toEqual([])
  })

  it('깨진 커밋 줄은 그 줄만 버린다', () => {
    const [system] = parseSystems([
      { ...good, commits: [...good.commits, [400, 99, 0, 0, 'bad kind'], ['x', 0, 0, 0, 'bad time'], [500, 0, 0, 0]] },
    ])
    expect(system!.commits).toHaveLength(3)
  })

  it('가지 줄이 깨졌으면 가지를 버리고 모든 커밋을 본선으로 둔다', () => {
    const [system] = parseSystems([{ ...good, branches: [['feat/x']] }])
    expect(system!.branches).toEqual([])
    expect(system!.commits.map((row) => row[2])).toEqual([0, 0, 0])
  })

  it('빠진 글자 필드는 빈 글자로 채운다', () => {
    const [system] = parseSystems([{ name: 'bare', commits: [] }])
    expect(system).toMatchObject({ description: '', createdAt: '', truncated: false, branches: [] })
  })
})

describe('스냅샷과 앱의 약속', () => {
  it('종류 번호를 네 묶음으로 나눈다', () => {
    expect(COMMIT_KINDS.map((_, index) => groupOf(index))).toEqual([
      'feat',
      'fix',
      'other',
      'other',
      'other',
      'other',
      'other',
      'other',
      'other',
      'other',
      'merge',
      'other',
    ])
    expect(groupOf(99)).toBe('other')
  })

  it('저장소의 스냅샷 파일을 앱이 읽을 수 있고, 버려지는 줄이 없다', () => {
    const snapshot = JSON.parse(readFileSync(join(process.cwd(), 'public/data/commits-snapshot.json'), 'utf8'))
    expect(Number.isNaN(Date.parse(snapshot.fetchedAt))).toBe(false)
    const systems = parseSystems(snapshot.systems)
    expect(systems.length).toBe(snapshot.systems.length)
    expect(systems.length).toBeGreaterThan(0)
    for (const [index, system] of systems.entries()) {
      expect(system.commits.length, system.name).toBe(snapshot.systems[index].commits.length)
      expect(system.branches.length, system.name).toBe(snapshot.systems[index].branches.length)
    }
  })
})
