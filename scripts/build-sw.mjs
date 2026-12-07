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
// 받지 않는 것: 글자 묶음별 글꼴 조각(870개, 쓰일 때 받아 저장), 컴포넌트 문서(histoire), 공유 미리보기 이미지·검색 로봇용 파일
export function isPrecached(file) {
  if (file.startsWith('histoire/') || file === '404.html') return false
  if (file.endsWith('index.html')) return true
  if (file.startsWith('assets/')) return /\.(js|css)$/.test(file) || /-ui-[^/]*\.woff2$/.test(file)
  if (file.startsWith('data/')) return file.endsWith('.json')
  if (file.startsWith('brand/')) return true
  return ['manifest.webmanifest', 'favicon.ico', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'].includes(file)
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
  const files = (await listFiles(dist)).filter(isPrecached).sort()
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
