// 성능 E2E 검사입니다. 3D 화면(WebGL 셰이더·three.js)이 첫 화면을 늦추거나, 배치를 흔들거나, 프레임을 오래 붙잡지 않는지 봅니다.
// Lighthouse는 처음 그릴 때까지만 재므로, 여기서는 연출이 도는 동안의 프레임도 잽니다.
// 로컬은 장비 부하에 따라 값이 크게 흔들려 기록만 남기고, 기준은 CI에서만 겁니다.

import { expect, test, type Page } from '@playwright/test'

// 모을 지표: LCP(가장 큰 내용이 보인 시각), CLS(배치 밀림 합계), 긴 작업(50ms 넘게 메인 스레드를 붙잡은 횟수)
interface Vitals {
  lcp: number
  cls: number
  longTasks: number
}

// 페이지의 window에 지표를 담아 둘 자리(타입 선언)
declare global {
  interface Window {
    __vitals?: Vitals
  }
}

// 연출을 켠 채로 잽니다.
test.use({ reducedMotion: 'no-preference', locale: 'ko-KR' })
test.skip(({ isMobile }) => isMobile, '프레임은 데스크톱 화면 크기에서 한 번만 잽니다')

// 잴 화면들. globe: true면 지구본 보기로 바꾼 뒤 잽니다.
const SCREENS = [
  { name: '홈(셰이더 별밭)', path: '/' },
  { name: '관제(지구본)', path: '/control?sat=25544', globe: true },
  { name: '우주에서 지구를 보다', path: '/earth' },
  { name: '이벤트(블랙홀)', path: '/event' },
]

// 페이지를 열기 전에 LCP·CLS·긴 작업을 모으는 관찰자를 심습니다(web-vitals와 같은 성능 항목).
async function observe(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const vitals: Vitals = { lcp: 0, cls: 0, longTasks: 0 }
    window.__vitals = vitals
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) vitals.lcp = entry.startTime
      // buffered: true → 관찰자를 달기 전에 생긴 항목도 받습니다.
    }).observe({ type: 'largest-contentful-paint', buffered: true })
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        // 사용자 입력 직후의 밀림은 CLS에 넣지 않습니다(입력에 따른 변화는 예상된 것).
        if ('hadRecentInput' in entry && 'value' in entry && !entry.hadRecentInput && typeof entry.value === 'number')
          vitals.cls += entry.value
      }
    }).observe({ type: 'layout-shift', buffered: true })
    new PerformanceObserver((list) => {
      vitals.longTasks += list.getEntries().length
    }).observe({ type: 'longtask', buffered: true })
  })
}

// ms 동안 requestAnimationFrame 간격을 모아 평균 fps와 95번째 백분위 프레임 시간을 돌려줍니다.
const sampleFrames = (page: Page, ms: number) =>
  page.evaluate(
    (duration) =>
      new Promise<{ fps: number; p95: number }>((resolve) => {
        const gaps: number[] = []
        let last = performance.now()
        const start = last
        // 프레임마다 직전 프레임과의 간격을 적습니다.
        const tick = (now: number) => {
          gaps.push(now - last)
          last = now
          if (now - start < duration) requestAnimationFrame(tick)
          else {
            // 간격을 정렬해 95번째 백분위(가장 느린 5%를 뺀 최악)를 구합니다.
            const sorted = [...gaps].sort((a, b) => a - b)
            resolve({ fps: (gaps.length * 1000) / (now - start), p95: sorted[Math.floor(sorted.length * 0.95)] ?? 0 })
          }
        }
        requestAnimationFrame(tick)
      }),
    ms,
  )

for (const { name, path, globe } of SCREENS) {
  test(`${name}: Web Vitals와 프레임이 기준 안이다`, async ({ page }, testInfo) => {
    await observe(page)
    await page.goto(path)
    await expect(page.locator('h1').first()).toBeAttached()
    if (globe) await page.getByRole('button', { name: '지구본' }).click()
    // 프리로더·첫 연출이 끝난 뒤, 연출이 도는 동안을 잽니다.
    await page.waitForTimeout(2500)
    const frames = await sampleFrames(page, 3000)
    const vitals = await page.evaluate(() => window.__vitals ?? { lcp: 0, cls: 0, longTasks: 0 })
    // 어떤 그래픽 장치로 그리는지 읽습니다.
    const renderer = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl')
      const info = gl?.getExtension('WEBGL_debug_renderer_info')
      return info && gl ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'none'
    })
    // GPU 없이 CPU로 그리는 렌더러(SwiftShader·llvmpipe)에서는 전체 화면 셰이더가 몇 fps밖에 나오지 않습니다(실기기와 무관).
    // 그때는 화면이 멈추지 않는지(한 프레임이 1초를 넘지 않음)만 보고, GPU가 있으면 부드러움(20 fps, 95번째 프레임 150ms)까지 봅니다.
    const software = /swiftshader|llvmpipe|software|none/i.test(renderer)
    const result = {
      renderer,
      lcpMs: Math.round(vitals.lcp),
      cls: Number(vitals.cls.toFixed(3)),
      longTasks: vitals.longTasks,
      fps: Math.round(frames.fps),
      p95FrameMs: Math.round(frames.p95),
    }
    // 결과를 테스트 보고서와 콘솔에 남깁니다.
    testInfo.annotations.push({ type: 'performance', description: JSON.stringify(result) })
    console.log(`${name} ${JSON.stringify(result)}`)
    // 기준은 CI에서만 겁니다. expect.soft는 실패해도 나머지 기준을 계속 확인합니다.
    if (!process.env.CI) return
    expect.soft(result.cls, 'CLS').toBeLessThan(0.1)
    expect.soft(result.lcpMs, 'LCP(ms)').toBeLessThan(4000)
    expect.soft(result.fps, '평균 fps').toBeGreaterThanOrEqual(software ? 1 : 20)
    expect.soft(result.p95FrameMs, '95번째 프레임 시간(ms)').toBeLessThan(software ? 1000 : 150)
  })
}

// 궤도 스냅샷을 쓰지 않는 화면은 HTML에서 미리 받기(preload)를 빼야 "preloaded but not used" 경고가 나지 않습니다.
// 운영(Cloudflare Pages)처럼 미리보기 서버도 끝 빗금 없는 주소(/earth)에 그 화면의 HTML을 내야 합니다.
test('스냅샷을 쓰지 않는 화면의 HTML에는 궤도 스냅샷 preload가 없다', async ({ request }) => {
  for (const path of ['/earth', '/event', '/galaxy', '/nope']) {
    const html = await (await request.get(path)).text()
    expect(html, path).not.toContain('tle-snapshot.json')
  }
  // 없는 주소는 운영처럼 404 상태로 냅니다.
  expect((await request.get('/nope')).status()).toBe(404)
  // 스냅샷을 쓰는 화면은 그대로 미리 받습니다.
  expect(await (await request.get('/control')).text()).toContain('tle-snapshot.json')
})
