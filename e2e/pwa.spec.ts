// 서비스 워커(오프라인 저장) E2E 검사입니다. 다른 테스트는 서비스 워커를 막고 돌리고(playwright.config.ts), 여기서만 켭니다.
// 한 번 방문해 서비스 워커가 설치된 뒤에는, 네트워크를 통째로 끊어도(서버에 닿지 않아도) 모든 화면이 떠야 합니다.

import { expect, test, type Page } from '@playwright/test'

test.use({ serviceWorkers: 'allow', reducedMotion: 'reduce', locale: 'ko-KR' })

// 돌아볼 화면과 기대하는 문서 제목(e2e/offline.spec.ts와 같은 목록)
const SCREENS = [
  { path: '/control?sat=25544', heading: /위성 관제/ },
  { path: '/catalog', heading: /위성 카탈로그/ },
  { path: '/observatory', heading: /천체 관측/ },
  { path: '/earth', heading: /우주에서 지구를 보다/ },
  { path: '/event', heading: /사건의 지평선/ },
  { path: '/galaxy', heading: /커밋 은하수/ },
  { path: '/', heading: /Beyond the Quasar|쿼사르/ },
]

// 첫 화면을 열고, 서비스 워커가 설치(미리 받기)를 마치고 이 탭을 맡을 때까지 기다립니다.
async function installServiceWorker(page: Page): Promise<void> {
  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
}

test.describe('오프라인 저장(서비스 워커)', () => {
  // 홈은 셰이더 화면이고 화면 일곱 개를 차례로 엽니다(제한 시간 세 배).
  test.slow()

  test('한 번 방문하면 네트워크가 끊겨도 가 본 적 없는 화면까지 모두 뜬다', async ({ page, context }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))
    // 네트워크를 끊은 뒤 받지 못한 앱 파일(JS·CSS·글꼴). 화면에 쓰이는 것은 모두 미리 받아 두었어야 합니다.
    const missing: string[] = []
    page.on('requestfailed', (request) => {
      const { pathname } = new URL(request.url())
      if (pathname.startsWith('/assets/')) missing.push(pathname)
    })
    await installServiceWorker(page)
    // 여기서부터 서버에 닿지 않습니다.
    await context.setOffline(true)
    for (const { path, heading } of SCREENS) {
      await page.goto(path)
      await expect(page, path).toHaveTitle(heading)
      await expect(page.locator('h1'), path).toHaveCount(1)
      // 오류 안내 없이 본문이 채워져 있어야 합니다(스냅샷도 저장해 둔 것으로 읽음).
      await expect(page.locator('main [role="alert"]'), path).toHaveCount(0)
      await expect.poll(async () => (await page.locator('main').innerText()).trim().length, { message: path }).toBeGreaterThan(100)
    }
    expect(pageErrors, '처리하지 못한 오류').toEqual([])
    expect(missing, '오프라인에서 받지 못한 앱 파일').toEqual([])
  })

  test('네트워크가 끊긴 채 없는 주소를 열면 앱의 404 화면이 뜬다', async ({ page, context }) => {
    await installServiceWorker(page)
    await context.setOffline(true)
    await page.goto('/no-such-orbit')
    await expect(page.getByRole('heading', { level: 1, name: '궤도를 벗어난 페이지입니다' })).toBeVisible()
  })

  test('미리 받아 둔 저장소는 하나이고, 컴포넌트 문서(/histoire/)는 가로채지 않는다', async ({ page }) => {
    await installServiceWorker(page)
    const keys = await page.evaluate(() => caches.keys())
    expect(keys).toHaveLength(1)
    expect(keys[0]).toMatch(/^btq-[0-9a-f]{12}$/)
    // 저장소에는 화면 HTML과 스냅샷이 들어 있고, 컴포넌트 문서는 없습니다.
    const urls = await page.evaluate(async () => {
      const cache = await caches.open((await caches.keys())[0] ?? '')
      return (await cache.keys()).map((request) => new URL(request.url).pathname)
    })
    expect(urls).toEqual(expect.arrayContaining(['/', '/control/', '/galaxy/', '/data/tle-snapshot.json']))
    expect(urls.some((url) => url.startsWith('/histoire/'))).toBe(false)
  })
})
