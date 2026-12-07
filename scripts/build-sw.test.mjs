// build-sw 단위 테스트입니다(Vitest). 서비스 워커가 미리 받아 둘 주소를 고르는 규칙과, sw.js에 값을 넣는 일을 확인합니다.

import { readFile } from 'node:fs/promises'

import { describe, expect, it } from 'vitest'

import { BUILD_LINE, injectBuild, isPrecached, toUrl } from './build-sw.mjs'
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
