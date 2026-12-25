// 커밋 은하수 화면이 읽는 스냅샷을 만듭니다. GitHub REST API에서 공개 저장소들의 커밋 기록을 받아
// public/data/commits-snapshot.json으로 저장합니다. 앱은 실행 중에 GitHub를 부르지 않고 이 파일만 읽습니다
// (오프라인에서도 화면이 뜨고, API 한도나 토큰이 방문자 브라우저에 필요하지 않게).
// 사용: bun run data:commits (주간 워크플로 refresh-tle.yml이 궤도와 함께 실행)
// 토큰: GITHUB_TOKEN 또는 GH_TOKEN 환경 변수가 있으면 씁니다(한도 시간당 5,000회). 없어도 되지만 시간당 60회라 모자랄 수 있습니다.
//       토큰은 요청 머리글에만 쓰고 파일에 남기지 않습니다. 공개 저장소의 공개 정보만 받습니다.
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// 누구의 저장소를 받을지
export const OWNER = 'ryushin01'
const API = 'https://api.github.com'
const OUTPUT = 'public/data/commits-snapshot.json'
// 저장소마다 받을 최근 커밋 수(한 쪽 100개씩 3쪽). 스냅샷 크기와 화면에 그릴 점의 수를 묶어 둡니다.
export const MAX_COMMITS = 300
const PER_PAGE = 100
// 커밋 제목은 이 길이까지만 남깁니다(스냅샷 크기를 줄이려고).
const SUBJECT_MAX = 72

// 커밋 종류. Conventional Commits의 머리말(feat:, fix: …)로 나누고, 병합 커밋과 그 밖의 것을 따로 둡니다.
// 스냅샷에는 이 목록에서의 순서(번호)만 적습니다. 순서를 바꾸면 앱의 같은 목록(entities/commit)도 함께 바꿔야 합니다.
export const COMMIT_KINDS = ['feat', 'fix', 'refactor', 'perf', 'docs', 'test', 'style', 'chore', 'ci', 'build', 'merge', 'other']
const KIND_PATTERN = /^(feat|fix|refactor|perf|docs|test|style|chore|ci|build)(\([^)]*\))?!?:/

// 커밋 메시지의 첫 줄로 종류 번호를 정합니다. 부모가 둘 이상이면 병합 커밋입니다.
export function kindOf(subject, parentCount) {
  if (parentCount > 1) return COMMIT_KINDS.indexOf('merge')
  const match = KIND_PATTERN.exec(subject)
  return COMMIT_KINDS.indexOf(match ? match[1] : 'other')
}

// 병합 커밋의 제목에서 가지 이름을 읽습니다.
// "Merge pull request #12 from ryushin01/feat/sky" → "feat/sky", "Merge branch 'fix/x'" → "fix/x". 못 읽으면 null
export function branchNameOf(subject) {
  const pull = /^Merge pull request #\d+ from [^/\s]+\/(\S+)/.exec(subject)
  if (pull) return pull[1]
  const branch = /^Merge (?:remote-tracking )?branch '([^']+)'/.exec(subject)
  return branch ? branch[1] : null
}

// API가 준 커밋 목록(최신이 먼저)을 "행성계 하나"의 자료로 바꿉니다.
// 본선: 가장 최신 커밋에서 첫 번째 부모만 따라간 사슬(main에 차례로 쌓인 커밋)
// 가지: 병합 커밋의 두 번째 부모에서 첫 번째 부모를 따라가며, 본선(이나 이미 정해진 가지)에 닿기 전까지의 커밋
// 돌려주는 commits는 오래된 것부터이고, 한 줄은 [시각(초), 종류 번호, 줄 번호(0 본선·1부터 가지), 병합 여부(0·1), 제목]입니다.
// branches의 한 줄은 [가지 이름, 그 가지를 합친 병합 커밋이 commits의 몇 번째인지]이고, 줄 번호 n의 가지가 branches[n - 1]입니다.
export function toSystem(repo, apiCommits) {
  // sha로 커밋을 찾을 수 있게 Map으로
  const bySha = new Map(apiCommits.map((item) => [item.sha, item]))
  // sha → 줄 번호
  const lane = new Map()
  const branches = []

  // 본선: 최신 커밋에서 첫 번째 부모를 따라갑니다. 받은 범위(최근 MAX_COMMITS개) 밖으로 나가면 멈춥니다.
  for (let item = apiCommits[0]; item; item = bySha.get(item.parents[0]?.sha)) lane.set(item.sha, 0)

  // 가지: 최신 병합부터 차례로, 두 번째(이후) 부모에서 시작해 첫 번째 부모를 따라갑니다.
  for (const merge of apiCommits) {
    for (const parent of merge.parents.slice(1)) {
      // 이미 줄이 정해진 커밋에서 시작하면(본선끼리의 병합 등) 새 가지가 아닙니다.
      if (!bySha.has(parent.sha) || lane.has(parent.sha)) continue
      branches.push({ name: branchNameOf(firstLine(merge.commit.message)) ?? `branch-${branches.length + 1}`, mergeSha: merge.sha })
      const index = branches.length
      for (let item = bySha.get(parent.sha); item && !lane.has(item.sha); item = bySha.get(item.parents[0]?.sha)) lane.set(item.sha, index)
    }
  }

  const rows = apiCommits
    // 어느 줄에도 닿지 못한 커밋(받은 범위가 잘려 이어지지 않는 조각)은 본선으로 둡니다.
    .map((item) => {
      const subject = firstLine(item.commit.message)
      return {
        sha: item.sha,
        row: [
          Math.floor(Date.parse(item.commit.committer?.date ?? item.commit.author?.date) / 1000),
          kindOf(subject, item.parents.length),
          lane.get(item.sha) ?? 0,
          item.parents.length > 1 ? 1 : 0,
          subject.slice(0, SUBJECT_MAX),
        ],
      }
    })
    // 시각을 읽지 못한 줄은 버리고, 오래된 것부터 놓습니다.
    .filter(({ row }) => Number.isFinite(row[0]))
    .reverse()
  // sha → commits에서의 순서(병합 커밋의 자리를 적어 두려고)
  const indexOf = new Map(rows.map(({ sha }, index) => [sha, index]))

  return {
    name: repo.name,
    description: repo.description ?? '',
    createdAt: repo.created_at,
    pushedAt: repo.pushed_at,
    // 받은 커밋이 한도에 닿았으면 더 오래된 커밋이 잘린 것입니다.
    truncated: apiCommits.length >= MAX_COMMITS,
    branches: branches.map(({ name, mergeSha }) => [name, indexOf.get(mergeSha) ?? -1]),
    commits: rows.map(({ row }) => row),
  }
}

const firstLine = (message) =>
  String(message ?? '')
    .split('\n', 1)[0]
    .trim()

// 저장하면 안 되는 이유를 돌려줍니다. 문제가 없으면 null
export function findCommitsProblem(systems, failures) {
  if (failures.length > 0) return `요청 실패 ${failures.length}건: ${failures.slice(0, 3).join(', ')}`
  if (systems.length === 0) return '저장소가 없습니다'
  if (!systems.some((system) => system.commits.length > 0)) return '커밋이 없습니다'
  return null
}

// 공개 저장소 목록(내가 만든 것만: 포크·보관된 저장소 제외). 한 쪽에 100개까지만 오므로 다 채운 쪽이 오면 다음 쪽도 받습니다.
// 중간 쪽 요청이 실패하면 getJson이 빈 배열을 주고 실패로 적어 두므로, 잘린 목록은 스냅샷으로 저장되지 않습니다.
export async function listRepos(getJson) {
  const repos = []
  for (let page = 1; ; page++) {
    const batch = await getJson(`${API}/users/${OWNER}/repos?type=owner&per_page=${PER_PAGE}&sort=created&direction=asc&page=${page}`)
    repos.push(...batch)
    if (batch.length < PER_PAGE) break
  }
  return repos.filter((repo) => !repo.fork && !repo.private && !repo.archived)
}

// ── 아래는 실제로 받는 부분(직접 실행했을 때만) ──────────────────────────

// 요청 실패를 모아 둡니다. 하나라도 있으면 스냅샷을 쓰지 않습니다(반쯤 빈 은하를 올리지 않게).
const failures = []

async function getJson(url) {
  const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN
  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'commits-snapshot-script',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
    if (response.ok) return await response.json()
    // 빈 저장소는 409를 줍니다. 실패가 아니라 "커밋 없음"으로 봅니다.
    if (response.status === 409) return []
    failures.push(`${response.status} ${url}`)
  } catch (error) {
    failures.push(`${error instanceof Error ? error.message : error} ${url}`)
  }
  return []
}

async function main() {
  const repos = await listRepos(getJson)
  const systems = []
  for (const repo of repos) {
    // 기본 가지에서 닿는 커밋을 최신부터 받습니다(병합으로 들어온 가지의 커밋도 함께 옴).
    const commits = []
    for (let page = 1; commits.length < MAX_COMMITS; page++) {
      const batch = await getJson(`${API}/repos/${OWNER}/${repo.name}/commits?sha=${repo.default_branch}&per_page=${PER_PAGE}&page=${page}`)
      commits.push(...batch)
      // 한 쪽을 다 채우지 못했으면 마지막 쪽입니다.
      if (batch.length < PER_PAGE) break
    }
    const system = toSystem(repo, commits.slice(0, MAX_COMMITS))
    systems.push(system)
    console.log(`${repo.name}: 커밋 ${system.commits.length}개, 가지 ${system.branches.length}개`)
  }

  const problem = findCommitsProblem(systems, failures)
  if (problem) {
    console.error(`기존 스냅샷을 유지합니다: ${problem}`)
    process.exit(1)
  }
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  // 파일이 크므로 들여쓰지 않고, 저장소마다 한 줄씩 두어 다음에 받았을 때 바뀐 저장소만 차이로 보이게 합니다.
  const body = systems.map((system) => JSON.stringify(system)).join(',\n')
  await writeFile(
    path.join(root, OUTPUT),
    `{"fetchedAt":${JSON.stringify(new Date().toISOString())},"source":"GitHub REST API","owner":"${OWNER}","kinds":${JSON.stringify(COMMIT_KINDS)},"systems":[\n${body}\n]}\n`,
  )
  console.log(`저장: 저장소 ${systems.length}개, 커밋 ${systems.reduce((sum, system) => sum + system.commits.length, 0)}개`)
}

// 직접 실행했을 때만 받습니다(테스트가 위 함수들을 import할 때는 요청하지 않음).
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main()
