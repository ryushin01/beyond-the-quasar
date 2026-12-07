// build-sw 단위 테스트입니다(Vitest). 서비스 워커가 미리 받아 둘 주소를 고르는 규칙과, sw.js에 값을 넣는 일을 확인합니다.

import { readFile } from 'node:fs/promises'

import { describe, expect, it } from 'vitest'

import { BUILD_LINE, injectBuild, isPrecached, latinFontFiles, toUrl } from './build-sw.mjs'
import { PAGES } from './route-html.mjs'

describe('isPrecached', () => {
  it('화면별 HTML, JS·CSS, 화면 글자 글꼴, 스냅샷, 설치 정보를 받는다', () => {
    const files = [
      'index.html',
      'control/index.html',
      'assets/index-abc.js',
      'assets/index-abc.css',
      'assets/a2z-400-ui-abc.woff2',
      'data/tle-snapshot.json',
      'manifest.webmanifest',
      'icon-192.png',
      'brand/logo.jpg',
    ]
    expect(files.filter(isPrecached)).toEqual(files)
  })

  it('글자 묶음별 글꼴 조각, 컴포넌트 문서, 404 화면, 공유 미리보기 이미지는 받지 않는다', () => {
    const files = [
      'assets/a2z-400-12-abc.woff2',
      'assets/a2z-400-ui-abc.woff',
      'histoire/index.html',
      'histoire/assets/x.js',
      '404.html',
      'og.jpg',
      'robots.txt',
      'sitemap.xml',
      '_headers',
      'sw.js',
    ]
    expect(files.filter(isPrecached)).toEqual([])
  })
})

describe('latinFontFiles', () => {
  const face = (file, range) => `@font-face{font-family:A2Z;src:url(/assets/${file}) format("woff2");unicode-range:${range}}`

  it('영문·숫자·기호가 하나라도 든 조각만 고른다', () => {
    const css = [
      face('a2z-400-119-a.woff2', 'U+20-22,U+41-47,U+201c-201d'),
      // 한글 사이에 영문 한 글자(H)가 끼어 있는 조각
      face('a2z-400-117-b.woff2', 'U+48,U+b178,U+b514'),
      face('hanken-latin-400-normal-c.woff2', 'U+0000-00FF,U+0131'),
      // 한글만
      face('a2z-400-12-d.woff2', 'U+ac00-ac01,U+ac04'),
      // 확장 라틴(영문 기본 글자 없음)
      face('hanken-latin-ext-400-normal-e.woff2', 'U+0100-02BA'),
    ].join('')
    expect(latinFontFiles(css)).toEqual([
      'assets/a2z-400-119-a.woff2',
      'assets/a2z-400-117-b.woff2',
      'assets/hanken-latin-400-normal-c.woff2',
    ])
  })

  it('글자 범위가 없는 글꼴은 고르고, woff2가 아닌 선언은 넘어가며, 같은 파일은 한 번만 담는다', () => {
    const css =
      '@font-face{font-family:X;src:url(/assets/x.woff2) format("woff2")}' +
      '@font-face{font-family:Y;src:url(/assets/y.woff) format("woff");unicode-range:U+41}' +
      face('z.woff2', 'U+41') +
      face('z.woff2', 'U+42')
    expect(latinFontFiles(css)).toEqual(['assets/x.woff2', 'assets/z.woff2'])
  })
})

describe('toUrl', () => {
  it('index.html은 폴더 주소로, 그 밖에는 파일 주소로 바꾼다', () => {
    expect(toUrl('index.html')).toBe('/')
    expect(toUrl('control/index.html')).toBe('/control/')
    expect(toUrl('assets/index-abc.js')).toBe('/assets/index-abc.js')
  })

  it('화면마다 만든 HTML의 주소는 화면 주소에 /를 붙인 것이다', () => {
    for (const page of PAGES) expect(toUrl(`${page.path.slice(1)}/index.html`)).toBe(`${page.path}/`)
  })
})

describe('injectBuild', () => {
  it('public/sw.js의 BUILD 줄을 실제 값으로 바꾼다', async () => {
    // 테스트는 저장소 루트에서 돕니다.
    const source = await readFile('public/sw.js', 'utf8')
    const built = injectBuild(source, { version: 'abc', urls: ['/', '/assets/a.js'] })
    expect(built).not.toContain(BUILD_LINE)
    expect(built).toContain('const BUILD = {"version":"abc","urls":["/","/assets/a.js"]}')
  })

  it('BUILD 줄이 없으면 멈춘다', () => {
    expect(() => injectBuild('// 빈 파일', { version: 'abc', urls: [] })).toThrow('BUILD 줄')
  })
})
