// 빌드한 index.html을 바탕으로, 화면마다 제목·설명·공유 미리보기(OG)가 다른 HTML을 만듭니다.
// 이 앱은 화면을 자바스크립트로 그리는 SPA라서, 자바스크립트를 실행하지 않는 검색 로봇과
// 링크 미리보기(카카오톡·슬랙 등)는 index.html에 적힌 내용만 봅니다. 그래서 화면별 HTML을 미리 만들어 둡니다.
// 사용: vite build 뒤에 node scripts/route-html.mjs (bun run build가 함께 실행)

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// 운영 주소(OG의 주소에 씀)
export const SITE_URL = 'https://beyond-the-quasar-ryushin01.pages.dev'

// 화면 주소와 번역 키(titles·descriptions). src/shared/config/routes.ts의 ROUTES와 같아야 합니다(테스트로 확인).
// 화면을 새로 만들면 여기에 더합니다. usesSnapshot: false는 궤도 스냅샷을 쓰지 않는 화면입니다.
export const PAGES = [
  { path: '/control', key: 'control' },
  { path: '/catalog', key: 'catalog' },
  { path: '/observatory', key: 'observatory' },
  { path: '/earth', key: 'earth', usesSnapshot: false },
  { path: '/event', key: 'event', usesSnapshot: false },
  { path: '/galaxy', key: 'galaxy', usesSnapshot: false },
]

// index.html은 궤도 스냅샷을 메인 스크립트를 다 받기 전부터 미리 받습니다(as="fetch" crossorigin이어야 fetch()가 재사용).
// 스냅샷을 쓰지 않는 화면(지구·이벤트·404)의 HTML에서는 이 줄을 빼려고, 그 줄을 찾는 정규식입니다.
const SNAPSHOT_PRELOAD = /\n\s*<link rel="preload" href="\/data\/tle-snapshot\.json"[^>]*\/>/

// HTML에 넣어도 안전하게 특수 문자를 바꿉니다(& " < >).
const escapeHtml = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

// 태그 하나를 바꿉니다. 바꿀 태그가 없으면 조용히 넘어가지 않고 실패합니다(index.html 구조가 바뀐 것을 알리기 위해).
function replaceOnce(html, pattern, replacement, label) {
  if (!pattern.test(html)) throw new Error(`index.html에서 ${label}을(를) 찾지 못했습니다`)
  return html.replace(pattern, replacement)
}

// index.html의 제목·설명·OG 값을 바꾼 HTML을 돌려줍니다.
export function routeHtml(html, { title, description, url, noindex = false, usesSnapshot = true }) {
  // 제목과 설명을 안전한 글자로
  const t = escapeHtml(title)
  const d = escapeHtml(description)
  let out = html
  // <title>, 설명, OG 제목·설명·주소를 차례로 바꿉니다.
  out = replaceOnce(out, /<title>[^<]*<\/title>/, `<title>${t}</title>`, '<title>')
  out = replaceOnce(out, /<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${d}" />`, 'description')
  out = replaceOnce(out, /<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${t}" />`, 'og:title')
  out = replaceOnce(
    out,
    /<meta property="og:description" content="[^"]*" \/>/,
    `<meta property="og:description" content="${d}" />`,
    'og:description',
  )
  out = replaceOnce(out, /<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${escapeHtml(url)}" />`, 'og:url')
  // 검색 결과에 넣지 말라는 표시(404 화면)
  if (noindex) out = out.replace('</head>', '    <meta name="robots" content="noindex" />\n  </head>')
  // 궤도 스냅샷을 쓰지 않는 화면에서 미리 받으면 내려받기만 낭비하고 콘솔 경고가 남습니다.
  if (!usesSnapshot) out = out.replace(SNAPSHOT_PRELOAD, '')
  return out
}

// dist/index.html을 읽어 화면별 HTML과 404.html을 씁니다.
async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const dist = path.join(root, 'dist')
  const html = await readFile(path.join(dist, 'index.html'), 'utf8')
  // 제목·설명은 한국어 번역 파일에서 가져옵니다.
  const ko = JSON.parse(await readFile(path.join(root, 'src/shared/i18n/locales/ko.json'), 'utf8'))

  // 화면마다 dist/<화면>/index.html을 만듭니다. Cloudflare Pages가 /control 요청에 이 파일을 그대로 냅니다.
  for (const page of PAGES) {
    const out = routeHtml(html, {
      title: ko.titles[page.key],
      description: ko.descriptions[page.key],
      url: `${SITE_URL}${page.path}`,
      usesSnapshot: page.usesSnapshot,
    })
    await mkdir(path.join(dist, page.path), { recursive: true })
    await writeFile(path.join(dist, page.path, 'index.html'), out)
  }
  // 없는 주소에는 Cloudflare Pages가 404.html을 404 상태로 돌려줍니다. 앱은 그대로 떠서 '페이지를 찾을 수 없음' 화면을 그립니다.
  await writeFile(
    path.join(dist, '404.html'),
    routeHtml(html, {
      title: ko.titles.notFound,
      description: ko.descriptions.notFound,
      url: SITE_URL,
      noindex: true,
      usesSnapshot: false,
    }),
  )
  // 끝났음을 알립니다.
  console.log(`화면별 HTML ${PAGES.length}개와 404.html을 만들었습니다.`)
}

// 직접 실행했을 때만 파일을 씁니다(테스트가 import할 때는 쓰지 않음).
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main()
