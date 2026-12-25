// 커밋 스냅샷 받기(fetch-commits.mjs)의 변환·확인 함수를 검사합니다. 실제 요청은 보내지 않고 API 응답 견본을 씁니다.
import { describe, expect, it } from 'vitest'

import { COMMIT_KINDS as APP_KINDS } from '../src/entities/commit/model/types.ts'
import { branchNameOf, COMMIT_KINDS, findCommitsProblem, kindOf, listRepos, toSystem } from './fetch-commits.mjs'

const repo = { name: 'sample', description: null, created_at: '2026-11-01T00:00:00Z', pushed_at: '2026-11-03T00:00:00Z' }
// API 응답의 커밋 하나(필요한 필드만)
const commit = (sha, parents, message, date) => ({
  sha,
  parents: parents.map((parent) => ({ sha: parent })),
  commit: { message, committer: { date } },
})

// 최신이 먼저 옵니다. a ← b ← d(병합) 본선에, c가 b에서 갈라져 d로 합쳐진 모양
const history = [
  commit('d', ['b', 'c'], 'Merge pull request #7 from ryushin01/feat/sky\n\n본문', '2026-11-03T00:00:00Z'),
  commit('c', ['b'], 'feat(sky): 별자리', '2026-11-02T12:00:00Z'),
  commit('b', ['a'], 'fix: 고침', '2026-11-02T00:00:00Z'),
  commit('a', [], '처음', '2026-11-01T00:00:00Z'),
]

describe('kindOf · branchNameOf', () => {
  it('종류 목록이 앱(entities/commit)의 목록과 같다(번호로 주고받으므로 순서까지)', () => {
    expect(COMMIT_KINDS).toEqual([...APP_KINDS])
  })

  it('Conventional Commits 머리말로 종류를 정하고, 부모가 둘이면 병합이다', () => {
    const name = (subject, parents = 1) => COMMIT_KINDS[kindOf(subject, parents)]
    expect(name('feat: a')).toBe('feat')
    expect(name('fix(map)!: b')).toBe('fix')
    expect(name('docs: c')).toBe('docs')
    expect(name('처음')).toBe('other')
    expect(name('feat: 병합처럼 보이지만', 2)).toBe('merge')
  })

  it('병합 제목에서 가지 이름을 읽는다', () => {
    expect(branchNameOf('Merge pull request #12 from ryushin01/feat/sky-dome')).toBe('feat/sky-dome')
    expect(branchNameOf("Merge branch 'fix/x' into main")).toBe('fix/x')
    expect(branchNameOf('feat: a')).toBeNull()
  })
})

describe('toSystem', () => {
  const system = toSystem(repo, history)

  it('오래된 것부터 놓고, 첫 번째 부모 사슬을 본선(0)으로·병합으로 들어온 커밋을 가지(1)로 나눈다', () => {
    expect(system.commits.map((row) => row[4])).toEqual([
      '처음',
      'fix: 고침',
      'feat(sky): 별자리',
      'Merge pull request #7 from ryushin01/feat/sky',
    ])
    expect(system.commits.map((row) => row[2])).toEqual([0, 0, 1, 0])
    expect(system.commits.map((row) => row[3])).toEqual([0, 0, 0, 1])
  })

  it('가지 이름과 병합 커밋의 자리를 적는다', () => {
    expect(system.branches).toEqual([['feat/sky', 3]])
  })

  it('시각은 Unix 초, 설명이 없으면 빈 글자, 한도에 닿지 않았으면 잘리지 않은 것으로 적는다', () => {
    expect(system.commits[0][0]).toBe(Date.parse('2026-11-01T00:00:00Z') / 1000)
    expect(system).toMatchObject({ name: 'sample', description: '', truncated: false })
  })

  it('받은 범위 밖의 부모를 가리켜도(잘린 기록) 깨지지 않는다', () => {
    const cut = toSystem(repo, history.slice(0, 2))
    expect(cut.commits).toHaveLength(2)
    expect(cut.commits.map((row) => row[2])).toEqual([1, 0])
  })

  it('커밋이 없는 저장소도 받는다', () => {
    expect(toSystem(repo, [])).toMatchObject({ commits: [], branches: [] })
  })
})

describe('findCommitsProblem', () => {
  const system = toSystem(repo, history)
  it('요청이 하나라도 실패했거나 저장소·커밋이 없으면 저장하지 않는다', () => {
    expect(findCommitsProblem([system], ['500 url'])).toMatch(/요청 실패 1건/)
    expect(findCommitsProblem([], [])).toMatch(/저장소/)
    expect(findCommitsProblem([toSystem(repo, [])], [])).toMatch(/커밋/)
  })
  it('문제가 없으면 null이다', () => {
    expect(findCommitsProblem([system], [])).toBeNull()
  })
})

describe('listRepos', () => {
  // 쪽 번호에 맞춰 잘라 주는 가짜 API. 공개 저장소 total개가 있는 계정처럼 답합니다.
  const fakeApi = (total, extra = []) => {
    const all = [...Array.from({ length: total }, (_, index) => ({ name: `repo-${index + 1}` })), ...extra]
    const calls = []
    const getJson = async (url) => {
      calls.push(url)
      const page = Number(new URL(url).searchParams.get('page') ?? 1)
      const perPage = Number(new URL(url).searchParams.get('per_page'))
      return all.slice((page - 1) * perPage, page * perPage)
    }
    return { getJson, calls }
  }

  it('저장소가 100개를 넘으면 다음 쪽까지 받는다', async () => {
    const { getJson, calls } = fakeApi(101)
    const repos = await listRepos(getJson)
    expect(repos).toHaveLength(101)
    expect(repos.at(-1).name).toBe('repo-101')
    expect(calls).toHaveLength(2)
  })
  it('한 쪽을 다 채우지 못하면 거기서 멈추고, 포크·비공개·보관된 저장소는 뺀다', async () => {
    const { getJson, calls } = fakeApi(3, [
      { name: 'fork', fork: true },
      { name: 'private', private: true },
      { name: 'old', archived: true },
    ])
    const repos = await listRepos(getJson)
    expect(repos.map((repo) => repo.name)).toEqual(['repo-1', 'repo-2', 'repo-3'])
    expect(calls).toHaveLength(1)
  })
})
