// 빌드한 dist/sw.js(public/sw.js의 복사본)에 "미리 받아 둘 주소 목록"과 "버전"을 넣습니다.
// 서비스 워커는 설치할 때 이 주소들을 저장해 두어, 한 번 방문한 뒤에는 인터넷이 끊겨도 모든 화면이 뜹니다.
// 사용: vite build와 route-html 뒤에 node scripts/build-sw.mjs (bun run build가 함께 실행)

import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// public/sw.js에서 바꿔 넣을 줄
export const BUILD_LINE = "const BUILD = { version: 'dev', urls: [] }"

// 미리 받아 둘 파일인지 정합니다. file: dist 기준 상대 경로(예: 'assets/index-abc.js')
// 받는 것: 화면별 HTML, JS·CSS, 화면 글자 글꼴(*-ui-*.woff2), 스냅샷(data/*.json), 설치 정보·아이콘·로고
//          (영문·숫자가 든 글꼴 조각은 아래 latinFontFiles가 따로 고름)
// 받지 않는 것: 그 밖의 글자 묶음별 글꼴 조각(수백 개, 쓰일 때 받아 저장), 컴포넌트 문서(histoire), 공유 미리보기 이미지·검색 로봇용 파일
export function isPrecached(file) {
  if (file.startsWith('histoire/') || file === '404.html') return false
  if (file.endsWith('index.html')) return true
  if (file.startsWith('assets/')) return /\.(js|css)$/.test(file) || /-ui-[^/]*\.woff2$/.test(file)
  if (file.startsWith('data/')) return file.endsWith('.json')
  if (file.startsWith('brand/')) return true
  return ['manifest.webmanifest', 'favicon.ico', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'].includes(file)
}

// 글꼴 CSS에서 영문·숫자·기호(U+0020~007E)가 하나라도 든 글꼴 조각(woff2)을 고릅니다(글자 범위를 적지 않은 글꼴 포함).
// 글꼴은 글자 묶음(unicode-range)별로 잘게 나뉘어 있고, 위성 이름·숫자·영문 화면은 이 조각들을 씁니다.
// 화면 글자 파일(-ui-)에는 한글과 일부 기호만 있어, 이 조각이 없으면 가 본 적 없는 화면의 영문이 오프라인에서 대체 글꼴로 보입니다.
// css: 빌드된 CSS의 내용. 돌려주는 값: dist 기준 상대 경로 목록(예: 'assets/a2z-400-119-abc.woff2')
export function latinFontFiles(css) {
  const files = new Set()
  for (const [block] of css.matchAll(/@font-face\s*\{[^}]*\}/g)) {
    const range = /unicode-range:([^;}]*)/.exec(block)?.[1]
    const url = /url\(["']?\/([^)"']+\.woff2)["']?\)/.exec(block)?.[1]
    if (!url) continue
    // 범위가 없는 선언은 모든 글자를 맡는 글꼴이라 그 글꼴을 쓰는 화면에서 늘 받습니다(고름).
    // 범위는 "U+41", "U+20-7e"처럼 16진수로 적혀 있습니다. 하나라도 0x20~0x7e와 겹치면 고릅니다.
    const hasLatin = (range ?? 'U+20').split(',').some((part) => {
      const [from, to = from] = part.trim().replace(/^U\+/i, '').split('-')
      return Number.parseInt(from, 16) <= 0x7e && Number.parseInt(to, 16) >= 0x20
    })
    if (hasLatin) files.add(url)
  }
  return [...files]
}

// 파일 경로를 주소로 바꿉니다. 'index.html' → '/', 'control/index.html' → '/control/'(Cloudflare Pages가 내는 주소), 그 밖에는 앞에 /만 붙임
export function toUrl(file) {
  return `/${file.replace(/(^|\/)index\.html$/, '$1')}`
}

// 서비스 워커 소스의 BUILD 줄을 실제 값으로 바꿉니다. 줄을 찾지 못하면 멈춥니다(조용히 빈 목록으로 배포하지 않게).
export function injectBuild(source, build) {
  if (!source.includes(BUILD_LINE)) throw new Error('sw.js에서 BUILD 줄을 찾지 못했습니다')
  return source.replace(BUILD_LINE, `const BUILD = ${JSON.stringify(build)}`)
}

// 폴더 안의 모든 파일을 dist 기준 상대 경로로 모읍니다(하위 폴더 포함).
async function listFiles(root, folder = '') {
  const entries = await readdir(path.join(root, folder), { withFileTypes: true })
  const lists = await Promise.all(
    entries.map((entry) => {
      const relative = folder ? `${folder}/${entry.name}` : entry.name
      return entry.isDirectory() ? listFiles(root, relative) : [relative]
    }),
  )
  return lists.flat()
}

async function main() {
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
  const all = await listFiles(dist)
  // 영문·숫자가 든 글꼴 조각은 CSS를 읽어 고릅니다.
  const latin = new Set()
  for (const file of all.filter((name) => name.startsWith('assets/') && name.endsWith('.css'))) {
    for (const font of latinFontFiles(await readFile(path.join(dist, file), 'utf8'))) latin.add(font)
  }
  const files = all.filter((file) => isPrecached(file) || latin.has(file)).sort()
  // 버전: 미리 받을 파일들의 경로와 내용을 모두 넣은 지문. 하나라도 바뀌면 달라져 브라우저가 새 서비스 워커를 설치합니다.
  const hash = createHash('sha256')
  for (const file of files) hash.update(file).update(await readFile(path.join(dist, file)))
  const source = await readFile(path.join(dist, 'sw.js'), 'utf8')
  // 서비스 워커 자신의 내용도 지문에 넣습니다.
  const version = hash.update(source).digest('hex').slice(0, 12)
  await writeFile(path.join(dist, 'sw.js'), injectBuild(source, { version, urls: files.map(toUrl) }))
  console.log(`sw.js: 버전 ${version}, 미리 받을 주소 ${files.length}개`)
}

// 직접 실행했을 때만 dist를 고칩니다(테스트가 위 함수들을 import할 때는 실행하지 않음).
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main()
