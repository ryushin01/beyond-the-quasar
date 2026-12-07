// 한글 웹 글꼴을 줄여 만드는 스크립트입니다: bun run fonts (확인만: bun run fonts --check)
//
// 한글 글꼴은 글자가 1만 자가 넘어 통째로 받으면 수 MB입니다. 그래서 scripts/fonts/config.json에 적은 원본 글꼴에서 굵기마다 두 가지를 만듭니다.
// 1. 화면 글자 파일 <slug>/<slug>-<굵기>-ui.woff2
//    소스의 문자열·템플릿 글자에 쓰인 한글·기호만 담습니다. <slug>.css에 들어가 첫 화면 CSS와 함께 받습니다.
// 2. 조각 파일 <slug>/<slug>-<굵기>-<번호>.woff2
//    Google Fonts 한국어 글꼴과 같은 글자 묶음(최대 124조각)으로 나눈 파일입니다. <slug>-rest.css에 들어가
//    첫 화면 뒤에 붙고, 1에 없는 글자(사용자가 입력한 글자 등)를 쓸 때 그 글자가 든 조각만 받습니다.
//
// rest: false인 글꼴은 2를 만들지 않습니다. 화면 글자 밖의 글자는 CSS 글꼴 목록의 다음 글꼴(원본 글꼴의 조각 등)이 맡습니다.
// rename: true인 글꼴은 OFL 예약 이름 때문에 만든 파일의 글꼴 이름을 family로 바꿉니다(fontTools 필요, 파이썬은 FONT_PYTHON으로 바꿀 수 있음).
//
// 화면 글자가 바뀌면 다시 실행합니다. --check는 1에 빠진 글자가 있으면 실패합니다(단위 테스트 fonts.test.ts가 씀).
// 조각 파일은 글자가 바뀌어도 그대로라 없는 것만 만듭니다. 원본 글꼴을 바꿨으면 --all로 모두 다시 만듭니다.

import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
// fontverter: 글꼴 형식 바꾸기, harfbuzzjs: 글꼴 안의 글자 목록 읽기, subset-font: 고른 글자만 남긴 글꼴 만들기
import fontverter from 'fontverter'
import { Blob, Face } from 'harfbuzzjs'
import subsetFont from 'subset-font'

// TypeScript 파서. 있으면 코드에서 문자열·JSX 글자만 세고, 없으면(TypeScript 7 등) 주석까지 원문 전체를 셉니다(빠지는 글자가 없게).
const ts = await import('typescript').then((m) => m.default ?? m).catch(() => null)
const AST = typeof ts?.createSourceFile === 'function'

// 저장소 루트와, 루트 기준으로 파일을 읽는 도우미
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (file) => readFile(path.join(ROOT, file), 'utf8')
// 글꼴 설정과 글자 묶음(조각마다의 unicode-range) 목록
const config = JSON.parse(await read('scripts/fonts/config.json'))
const SLICES = JSON.parse(await read('scripts/fonts/ko-slices.json'))
// 명령줄 옵션: --check(확인만), --all(조각까지 모두 다시)
const CHECK = process.argv.includes('--check')
const ALL = process.argv.includes('--all')
// 만든 파일을 둘 폴더
const OUT = path.join(ROOT, config.outDir)
// 나머지 조각은 따로 둘 수 있습니다(Next.js처럼 public에 두고 주소로 붙일 때).
const REST = path.join(ROOT, config.restDir ?? config.outDir)
// 만든 CSS 맨 위에 넣는 안내
const HEADER = '/* bun run fonts로 만든 파일입니다. 직접 고치지 마세요. */\n'
// 줄인 파일에도 라이선스 설명(13)·주소(14) 이름표를 남깁니다(OFL은 고친 글꼴에도 저작권·라이선스 표시를 요구).
// 0~6번은 harfbuzz가 늘 남깁니다.
const LICENSE_NAME_IDS = [13, 14]

// 'U+ac00-ac0f, U+ac11' 같은 unicode-range 글자를 코드 포인트(글자 번호) 집합으로 바꿉니다.
function parseRange(text) {
  const set = new Set()
  for (const part of text.split(',')) {
    const [a, b] = part.trim().replace(/^U\+/i, '').split('-')
    if (!a) continue
    // U+4?? 같은 물음표 표기는 가장 작은 값(0)과 가장 큰 값(f)으로 풉니다.
    const lo = parseInt(a.replaceAll('?', '0'), 16)
    const hi = parseInt((b ?? a).replaceAll('?', 'f'), 16)
    for (let c = lo; c <= hi; c++) set.add(c)
  }
  return set
}

// 코드 포인트 집합을, 이어진 번호끼리 구간으로 묶은 unicode-range 글자로 바꿉니다.
function toRange(set) {
  const cps = [...set].sort((x, y) => x - y)
  const out = []
  for (let i = 0; i < cps.length; i++) {
    let j = i
    // i에서 시작해 번호가 1씩 이어지는 끝(j)을 찾습니다.
    while (j + 1 < cps.length && cps[j + 1] === cps[j] + 1) j++
    const hex = (c) => c.toString(16)
    // 하나뿐이면 U+ac00, 이어지면 U+ac00-ac0f
    out.push(i === j ? `U+${hex(cps[i])}` : `U+${hex(cps[i])}-${hex(cps[j])}`)
    i = j
  }
  return out.join(', ')
}

// 원문에 적힌 이스케이프(JS의 \uAC00·\u{1F370}, HTML의 &#xAC00;·&#44032;)를 실제 글자로 풉니다.
function unescapeAll(text) {
  // 글자 범위를 벗어난 값은 이스케이프가 아닌 것으로 보고 그대로 둡니다.
  const from = (code, raw) => (code <= 0x10ffff ? String.fromCodePoint(code) : raw)
  return text
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, (raw, hex) => from(parseInt(hex, 16), raw))
    .replace(/\\u([0-9a-fA-F]{4})/g, (raw, hex) => from(parseInt(hex, 16), raw))
    .replace(/&#x([0-9a-fA-F]+);/g, (raw, hex) => from(parseInt(hex, 16), raw))
    .replace(/&#(\d+);/g, (raw, dec) => from(Number(dec), raw))
}

// 폴더 안의 모든 파일을 차례로 내놓는 비동기 제너레이터입니다(만든 글꼴 폴더와 node_modules는 건너뜀).
async function* walk(dir) {
  if (!(await stat(dir)).isDirectory()) {
    yield dir
    return
  }
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (file !== OUT && file !== REST && entry.name !== 'node_modules') yield* walk(file)
    } else yield file
  }
}

// TypeScript 코드에서 문자열·템플릿·JSX 글자만 모읍니다(주석은 화면에 나오지 않으므로 뺌). 파서가 없으면 원문 전체
function codeText(file, text, parts) {
  if (!AST) {
    parts.push(text)
    return
  }
  // 코드를 구문 트리(AST)로 읽습니다.
  const kind = file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false, kind)
  // 트리를 돌며 문자열 종류의 노드만 모읍니다.
  const visit = (node) => {
    if (
      ts.isStringLiteralLike(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node) ||
      ts.isJsxText(node)
    )
      parts.push(node.text)
    ts.forEachChild(node, visit)
  }
  visit(source)
}

// Vue 파일(SFC)에서 화면에 나올 수 있는 글자만 모읍니다.
// <script>는 문자열만, <style>은 CSS 주석을 뺀 나머지(content: '◆' 등), 템플릿은 HTML 주석을 뺀 나머지를 셉니다.
// 주석까지 세면 설명용 한글 때문에 화면 글자 파일이 쓸데없이 커집니다.
function vueText(file, text, parts) {
  const rest = text
    .replace(/<script\b[^>]*>([\s\S]*?)<\/script>/g, (_all, code) => {
      codeText(`${file}.ts`, code, parts)
      return ''
    })
    .replace(/<style\b[^>]*>([\s\S]*?)<\/style>/g, (_all, css) => {
      parts.push(css.replace(/\/\*[\s\S]*?\*\//g, ''))
      return ''
    })
  parts.push(rest.replace(/<!--[\s\S]*?-->/g, ''))
}

// 화면에 나올 수 있는 글자의 집합: 코드의 문자열·템플릿 글자와 JSON 등 자료 파일의 글자(주석은 뺌)
async function screenText() {
  // 설정에 따로 적어 둔 글자(extra)에서 시작합니다.
  const parts = [config.extra ?? '']
  for (const dir of config.scan) {
    for await (const file of walk(path.join(ROOT, dir))) {
      // 테스트 파일(Cypress 컴포넌트 테스트 .cy 포함)의 글자는 화면에 나오지 않습니다.
      if (/\.(test|spec|stories|cy)\.[jt]sx?$/.test(file)) continue
      // JS·TS 파일
      if (/\.[cm]?[jt]sx?$/.test(file)) {
        codeText(file, await readFile(file, 'utf8'), parts)
        // JSON: 이스케이프된 글자(\ud7a3 등)도 풀어서 세도록, 읽어 들인 문자열 값을 모읍니다(깨진 JSON은 원문 그대로).
      } else if (file.endsWith('.json')) {
        const text = await readFile(file, 'utf8')
        const collect = (value) => {
          if (typeof value === 'string') parts.push(value)
          else if (value && typeof value === 'object') for (const item of Object.values(value)) collect(item)
        }
        try {
          collect(JSON.parse(text))
        } catch {
          parts.push(text)
        }
        // Vue 파일
      } else if (file.endsWith('.vue')) {
        vueText(file, await readFile(file, 'utf8'), parts)
        // 그 밖에 설정에 적은 자료 파일 확장자
      } else if (new RegExp(`\\.(${config.dataExtensions.join('|')})$`).test(file)) {
        parts.push(await readFile(file, 'utf8'))
      }
    }
  }
  // 모은 글자를 한 글자씩 돌며 코드 포인트 집합에 넣습니다(for…of는 이모지 같은 2칸짜리 글자도 한 글자로 셈).
  const set = new Set()
  for (const ch of unescapeAll(parts.join(''))) {
    const cp = ch.codePointAt(0)
    // 영문·숫자(ASCII)는 영문 글꼴이 맡으므로 그 밖의 글자만 셉니다.
    if (cp > 0x7e) set.add(cp)
  }
  return set
}

// 글꼴 파일에 들어 있는 글자(코드 포인트)의 집합
function cmapOf(sfnt) {
  const face = new Face(new Blob(sfnt), 0)
  const set = new Set(face.collectUnicodes())
  return set
}

// @font-face 규칙 한 줄. unicode-range를 적어 두면 브라우저는 그 범위의 글자가 화면에 있을 때만 파일을 받습니다.
const fontFace = (family, weight, url, range) =>
  `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:swap;` +
  `src:url('${url}') format('woff2');unicode-range:${range}}`

// 화면 글자를 모으고, 확인 결과를 담을 변수를 둡니다.
const screen = await screenText()
const missing = []
let checked = 0

// 글꼴마다
for (const font of config.fonts) {
  const { family, slug } = font
  const dir = path.join(OUT, slug)
  const restDir = path.join(REST, slug)
  await mkdir(dir, { recursive: true })
  await mkdir(restDir, { recursive: true })
  // 화면 글자 CSS 규칙, 이번에 쓴 파일, 조각 CSS 규칙
  const uiRules = []
  const written = []
  const restRules = []
  // 확인 모드에서는 이미 있는 CSS를 읽어 둡니다.
  const existingUi = CHECK && existsSync(path.join(OUT, `${slug}.css`)) ? await readFile(path.join(OUT, `${slug}.css`), 'utf8') : ''

  // 굵기마다
  for (const [weight, src] of Object.entries(font.weights)) {
    // 원본 글꼴에 있는 글자 가운데 화면에 쓰는 글자만 고릅니다.
    const original = await readFile(path.join(ROOT, src))
    const cmap = cmapOf(await fontverter.convert(original, 'sfnt'))
    const ui = new Set([...screen].filter((cp) => cmap.has(cp)))

    // 확인 모드: CSS에 적힌 unicode-range와 실제 화면 글자 파일의 글자 목록을 모두 확인합니다.
    if (CHECK) {
      const rule = existingUi.split('\n').find((line) => line.includes(`font-weight:${weight};`))
      const declared = rule ? parseRange(rule.match(/unicode-range:([^}]+)/)[1]) : new Set()
      const uiPath = path.join(dir, `${slug}-${weight}-ui.woff2`)
      if (!existsSync(uiPath)) {
        missing.push(`${family} ${weight}: ${path.relative(ROOT, uiPath)} 파일이 없습니다`)
        continue
      }
      const inFile = cmapOf(await fontverter.convert(await readFile(uiPath), 'sfnt'))
      // 화면 글자인데 CSS 범위나 파일에 없는 글자
      const lack = [...ui].filter((cp) => !declared.has(cp) || !inFile.has(cp))
      if (lack.length) missing.push(`${family} ${weight}: ${String.fromCodePoint(...lack)}`)
      checked = Math.max(checked, ui.size)
      continue
    }

    // 1. 화면 글자 파일을 만들어 쓰고, CSS 규칙을 더합니다.
    const uiName = `${slug}-${weight}-ui.woff2`
    const uiFont = await subsetFont(original, String.fromCodePoint(...ui), {
      targetFormat: 'woff2',
      preserveNameIds: LICENSE_NAME_IDS,
    })
    await writeFile(path.join(dir, uiName), uiFont)
    written.push(path.join(dir, uiName))
    uiRules.push(fontFace(family, weight, `./${slug}/${uiName}`, toRange(ui)))

    // 2. 조각 파일(rest: false면 건너뜀)
    for (const [index, range] of font.rest === false ? [] : SLICES.entries()) {
      // 이 조각의 글자 가운데 원본 글꼴에 있는 것
      const inFont = [...parseRange(range)].filter((cp) => cmap.has(cp))
      if (!inFont.length) continue
      const name = `${slug}-${weight}-${String(index).padStart(3, '0')}.woff2`
      // 이미 있는 조각은 다시 만들지 않습니다. 이름을 바꾸는 글꼴은 이전 실행에서 이름 바꾸기가 실패했을 수 있어 늘 다시 만듭니다.
      if (ALL || font.rename || !existsSync(path.join(restDir, name))) {
        const piece = await subsetFont(original, String.fromCodePoint(...inFont), {
          targetFormat: 'woff2',
          preserveNameIds: LICENSE_NAME_IDS,
        })
        await writeFile(path.join(restDir, name), piece)
        written.push(path.join(restDir, name))
      }
      // 화면 글자 파일에 있는 글자는 빼서, 같은 글자를 두 파일에서 받지 않게 합니다.
      const rest = new Set(inFont.filter((cp) => !ui.has(cp)))
      if (rest.size)
        restRules.push({
          index,
          weight,
          rule: fontFace(family, weight, `./${slug}/${name}`, toRange(rest)),
        })
    }
    console.log(`${family} ${weight}: 화면 글자 ${ui.size}자 (${(uiFont.length / 1024).toFixed(1)}KB)`)
  }

  // 확인 모드는 여기까지. 아래는 CSS를 쓰는 부분입니다.
  if (CHECK) continue
  await writeFile(path.join(OUT, `${slug}.css`), `${HEADER}${uiRules.join('\n')}\n`)
  // 같은 조각 번호의 굵기들을 이웃하게 두어, gzip이 반복되는 unicode-range를 잘 줄이게 합니다.
  restRules.sort((a, b) => a.index - b.index || Number(a.weight) - Number(b.weight))
  if (font.rest !== false) await writeFile(path.join(REST, `${slug}-rest.css`), `${HEADER}${restRules.map((r) => r.rule).join('\n')}\n`)
  // OFL 예약 이름이 있는 글꼴은 줄인 파일의 이름표도 바꿉니다(fontTools 필요: pip install fonttools brotli).
  if (font.rename && written.length)
    execFileSync(process.env.FONT_PYTHON ?? 'python3', [path.join(ROOT, 'scripts/fonts/rename-font.py'), family, ...written], {
      stdio: 'inherit',
    })
}

// 확인 모드의 결과: 빠진 글자가 있으면 실패(종료 코드 1)
if (CHECK) {
  if (missing.length) {
    console.error(`화면 글자 파일에 없는 글자가 있습니다. bun run fonts로 다시 만드세요.\n${missing.join('\n')}`)
    process.exit(1)
  }
  console.log(`OK: 화면 글자 ${checked}자가 모두 화면 글자 파일에 있습니다.`)
}
