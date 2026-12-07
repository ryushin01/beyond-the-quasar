// 배치 E2E 검사입니다. 가로 넘침, 프리로더, 모션 정지, 좁은 화면에서의 머리글 등 "모양이 깨지지 않는지"를 봅니다.

import { expect, test } from '@playwright/test'

// 넘침을 볼 화면들
const PATHS = ['/', '/control', '/catalog', '/observatory', '/earth', '/galaxy', '/missing']

// 동작 줄이기를 켠 경우와 끈 경우를 모두 봅니다(연출 중에 넘치는 일도 잡으려고).
for (const mode of ['reduce', 'no-preference'] as const) {
  test.describe(`모션 ${mode}`, () => {
    test.use({ reducedMotion: mode, locale: 'ko-KR' })

    for (const path of PATHS) {
      test(`${path}: 가로로 넘치지 않는다`, async ({ page }) => {
        await page.goto(path)
        // 연출이 있으면 등장 연출이 끝날 때까지(2.8초) 기다립니다.
        await page.waitForTimeout(mode === 'reduce' ? 300 : 2800)
        // 문서의 실제 너비가 화면 너비보다 크면 가로로 넘친 것입니다.
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(overflow).toBeLessThanOrEqual(0)
      })
    }
  })
}

test.describe('첫 화면', () => {
  test.use({ reducedMotion: 'no-preference', locale: 'ko-KR' })

  // 첫 방문에는 프리로더가 떴다가 사라지고, 새로 고침하면(같은 탭) 다시 뜨지 않습니다.
  test('프리로더가 끝나면 제목이 보이고 다음 방문에는 생략한다', async ({ page }) => {
    // 문서를 받자마자 돌아옵니다. 기본값(load 이벤트까지 기다림)이면 부하가 높을 때 프리로더가 이미 끝난 뒤에야 확인하게 됩니다.
    await page.goto('/', { waitUntil: 'commit' })
    // 부하가 높으면 프리로더가 뜨기까지와 끝나기까지가 길어지므로 넉넉히 기다립니다(연출 자체는 약 2.5초).
    test.slow()
    await expect(page.locator('.loader')).toBeAttached({ timeout: 15_000 })
    await expect(page.locator('.loader')).toHaveCount(0, { timeout: 20_000 })
    await expect(page.locator('.hero__char').first()).toBeInViewport()
    await page.reload()
    await expect(page.locator('.loader')).toHaveCount(0)
  })

  // 모션 정지 설정은 <html data-motion="off">로 반영되고 새로 고침해도 유지됩니다.
  test('모션 정지를 누르면 장식 움직임을 멈추고 설정이 유지된다', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: '모션 정지' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
    await expect(page.getByRole('button', { name: '모션 재생' })).toBeVisible()
  })
})

test.describe('헤더', () => {
  test.use({ reducedMotion: 'no-preference', locale: 'ko-KR' })

  // 고정 머리글이 스크롤 중에 문서 높이를 바꾸지 않는지(배치 밀림 방지)
  test('스크롤해도 문서 높이와 위치가 밀리지 않는다', async ({ page }) => {
    await page.goto('/catalog')
    await page.getByRole('button', { name: /AEHF-1 .* 상세 정보/ }).waitFor()
    const height = await page.evaluate(() => document.documentElement.scrollHeight)
    await page.evaluate(() => window.scrollTo(0, 900))
    // 스크롤이 그 위치에 닿을 때까지 기다린 뒤 높이를 비교합니다.
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(900)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height)
  })
})

test.describe('동작 줄이기', () => {
  test.use({ reducedMotion: 'reduce', locale: 'ko-KR' })

  // 동작 줄이기에서는 프리로더가 없고, 스크롤 연출로 흐려 두는 글자(선언문)도 처음부터 또렷합니다.
  test('프리로더 없이 내용이 바로 보이고 선언문이 읽힌다', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.loader')).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Beyond The Quasar')
    const opacity = await page
      .locator('.manifesto__word')
      .first()
      .evaluate((node) => getComputedStyle(node).opacity)
    expect(opacity).toBe('1')
  })
})

test.describe('헤더와 패널', () => {
  test.use({ reducedMotion: 'reduce', locale: 'ko-KR' })

  // 가장 좁은 화면(320px)에서 머리글 단추가 화면 밖으로 밀리지 않는지
  test('320px에서도 헤더의 메뉴와 검색 버튼이 화면 안에 있다', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('/catalog')
    for (const button of [page.getByRole('button', { name: '메뉴 열기' }), page.getByRole('button', { name: '검색', exact: true })]) {
      await expect(button).toBeVisible()
      // boundingBox: 요소의 화면 위 위치와 크기
      const box = (await button.boundingBox())!
      expect(box.x + box.width).toBeLessThanOrEqual(320)
    }
  })

  // 관제 패널의 탭이 가로 스크롤 없이 한 줄에 들어가는지(데스크톱 폭에서만)
  test('관제 패널의 탭 다섯 개가 스크롤 없이 모두 보인다', async ({ page }) => {
    test.skip(page.viewportSize()!.width < 1100, '데스크톱 패널 기준')
    await page.goto('/control')
    const tabs = page.getByRole('tab')
    await expect(tabs).toHaveCount(5)
    const panel = (await page.locator('.panels__tabs').boundingBox())!
    const last = (await tabs.last().boundingBox())!
    expect(last.x + last.width).toBeLessThanOrEqual(panel.x + panel.width)
  })
})
