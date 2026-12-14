// Vite(개발 서버·빌드 도구)와 Vitest(단위 테스트) 설정입니다. 한 파일에서 둘을 함께 정합니다.

import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import VueI18nPlugin from '@intlify/unplugin-vue-i18n/vite'
import { quasar, transformAssetUrls } from '@quasar/vite-plugin'
import vue from '@vitejs/plugin-vue'
import UnoCSS from 'unocss/vite'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// Vitest가 돌리는 중인지
const isTest = process.env.VITEST === 'true'

// satellite.js 7은 하나뿐인 진입점에서 WASM 일괄 계산 모듈(워커·top-level await)까지 함께 내보냅니다.
// 이 앱은 propagate 같은 JS 함수만 쓰므로 그 모듈을 빈 모듈로 바꾸는 Vite 플러그인입니다.
// 그대로 두면 빌드가 워커를 iife로 묶다 실패하고, 쓰지 않는 Emscripten 로더가 번들에 들어갑니다. [주의] 지우면 안 됩니다.
function satelliteJsWithoutWasm(): Plugin {
  // 가짜 모듈의 이름. 앞의 \0은 "실제 파일이 아님"을 뜻하는 Rollup 관례입니다.
  const stubId = '\0satellite-js-without-wasm'
  return {
    name: 'satellite-js-without-wasm',
    // 다른 플러그인보다 먼저 실행
    enforce: 'pre',
    // satellite.js의 진입점이 './wasm/index.js'를 가져오려 하면 가짜 모듈로 돌립니다.
    resolveId(source, importer) {
      if (source === './wasm/index.js' && importer && /[\\/]satellite\.js[\\/]dist[\\/]index\.js$/.test(importer)) return stubId
      return null
    },
    // 가짜 모듈의 내용은 빈 모듈
    load(id) {
      return id === stubId ? 'export {}' : null
    },
  }
}

// vite preview가 운영(Cloudflare Pages)처럼 화면 주소마다 그 화면의 HTML을 내게 합니다.
// /earth → dist/earth/index.html, 없는 주소 → dist/404.html(404 상태).
// 없으면 루트 index.html로 대신 내서, 궤도 스냅샷을 안 쓰는 화면에도 preload가 남아 콘솔 경고가 납니다(E2E·촬영이 이 서버를 씀).
function previewRouteHtml(): Plugin {
  return {
    name: 'preview-route-html',
    configurePreviewServer(server) {
      const dist = path.resolve(server.config.root, server.config.build.outDir)
      server.middlewares.use((req, res, next) => {
        const [pathname, query = ''] = (req.url ?? '').split('?')
        // 파일 요청(확장자 있음)은 그대로 둡니다.
        if (!pathname || path.extname(pathname)) return next()
        const hasSlash = pathname.endsWith('/')
        if (existsSync(path.join(dist, pathname, 'index.html'))) {
          // 끝 빗금이 없으면 붙여서 넘깁니다(정적 파일 처리기가 그 폴더의 index.html을 냄).
          if (!hasSlash) req.url = `${pathname}/${query ? `?${query}` : ''}`
          return next()
        }
        // 화면 폴더가 없는 주소: 404.html이 있으면(빌드가 만듦) 404 상태로 냅니다.
        const notFound = path.join(dist, '404.html')
        if (!existsSync(notFound)) return next()
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(readFileSync(notFound))
      })
    },
  }
}

export default defineConfig({
  plugins: [
    satelliteJsWithoutWasm(),
    previewRouteHtml(),
    // Vue SFC와 Quasar(쓰는 컴포넌트만 자동으로 가져옴). sassVariables: false → Quasar의 Sass 변수를 전역에 넣지 않습니다.
    vue({ template: { transformAssetUrls } }),
    quasar({ sassVariables: false }),
    // 테스트에서는 CSS를 검증하지 않으므로 UnoCSS 플러그인을 뺍니다.
    ...(isTest ? [] : [UnoCSS()]),
    // 번역 파일(JSON)을 빌드 때 미리 컴파일합니다.
    VueI18nPlugin({
      include: fileURLToPath(new URL('./src/shared/i18n/locales/**', import.meta.url)),
      strictMessage: false,
      // 메시지는 빌드 때 미리 컴파일하므로 런타임 컴파일러(약 17 kB)를 빼고, 쓰지 않는 전역 컴포넌트(i18n-t 등)·v-t도 설치하지 않습니다.
      dropMessageCompiler: true,
      fullInstall: false,
    }),
  ],
  // '@/…'를 src 폴더로 읽습니다.
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5173 },
  // 웹 워커(궤도 계산, entities/satellite/lib/orbit.worker.ts)는 따로 묶입니다. 워커도 satellite.js를 가져오므로 같은 플러그인을 거치게 하고,
  // 조각을 나눌 수 있게 ES 모듈로 내보냅니다.
  worker: { format: 'es', plugins: () => [satelliteJsWithoutWasm()] },
  // 개발 서버의 의존성 미리 묶기(esbuild)는 위 플러그인을 거치지 않으므로, ESM 전용인 satellite.js는 미리 묶지 않고 그대로 받습니다.
  optimizeDeps: { exclude: ['satellite.js'] },
  build: {
    // 조각 크기 경고 기준(kB). three.js 조각이 커서 올려 둡니다(실제 예산은 size-limit이 검사).
    chunkSizeWarningLimit: 900,
    // 글꼴은 글자 묶음별 조각이라 필요한 것만 받아야 합니다.
    // 작은 조각을 data: 주소로 CSS에 넣으면 모든 조각을 한꺼번에 받게 되므로 항상 파일로 내보냅니다.
    assetsInlineLimit: (file) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
    rollupOptions: {
      output: {
        // 자주 바뀌지 않는 라이브러리를 따로 묶어, 앱 코드만 바뀐 배포에서는 브라우저 캐시를 그대로 쓰게 합니다.
        manualChunks: {
          motion: ['gsap', 'lenis'],
          astro: ['satellite.js', 'astronomy-engine'],
          quasar: ['quasar'],
        },
      },
    },
  },
  test: {
    // 브라우저 흉내(jsdom) 환경에서 테스트합니다.
    environment: 'jsdom',
    // 파일마다 격리는 유지하면서 jsdom 환경을 작업자마다 한 번만 만듭니다.
    pool: 'vmThreads',
    // 테스트 파일, 테스트 앞에 돌릴 준비 파일, Quasar는 변환을 거쳐 불러옴, CSS는 읽지 않음
    include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'],
    setupFiles: ['./src/shared/lib/test/setup.ts'],
    server: { deps: { inline: ['quasar'] } },
    css: false,
    // bun run test:coverage(CI)에서만 켭니다. 로직 계층은 80%, 전체는 2026-11-27 측정값 아래로 내려가지 않게 막습니다.
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,vue}'],
      exclude: ['src/**/*.{test,cy}.ts', 'src/**/*.story.vue', 'src/**/*.d.ts', 'src/shared/lib/test/**', 'src/app/histoire.setup.ts'],
      reporter: ['text-summary', 'json-summary', 'html'],
      reportsDirectory: 'coverage',
      thresholds: {
        lines: 75,
        statements: 74,
        branches: 66,
        functions: 73,
        // 궤도·통과 예측·필터 계산, 천체·식 계산, 소행성·우주 기상 파서
        'src/entities/*/lib/**': { lines: 80, statements: 80, branches: 80, functions: 80 },
        // 데이터 요청(ofetch)
        'src/shared/api/**': { lines: 80, statements: 80, branches: 80, functions: 80 },
      },
    },
  },
})
