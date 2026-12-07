// 접근성 E2E 검사입니다. 빌드한 앱을 실제 브라우저로 열어 axe(자동 접근성 검사기)를 돌립니다.
// 화면마다 제목·언어·h1 하나를 확인하고, 어두운·밝은 테마와 주요 상태(대화상자, 탭, 보기 전환)에서 위반이 없는지 봅니다.

import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// axe 검사기를 만듭니다.
// 강조색은 사용자가 정한 진한 파랑(#1a3fe0) 한 가지라 검은 바탕에서 명도 대비를 보정하지 않습니다(프로젝트 방침: 디자인 우선).
// 그래서 색 대비 규칙만 빼고 나머지 axe 규칙은 그대로 검사합니다.
const axe = (page: Page) => new AxeBuilder({ page }).disableRules(['color-contrast'])
// 위반 목록을 "규칙 이름: 걸린 요소" 글자로 줄입니다. 실패했을 때 무엇이 어디서 걸렸는지 바로 보입니다.
const summarize = (results: Awaited<ReturnType<AxeBuilder['analyze']>>) =>
  results.violations.map((item) => `${item.id}: ${item.nodes[0]?.target}`)

// 검사할 화면과 기대하는 문서 제목. /missing은 없는 주소(404 화면)입니다.
const PAGES = [
  { path: '/', title: /Beyond the Quasar/ },
  { path: '/control', title: /위성 관제/ },
  { path: '/catalog', title: /위성 카탈로그/ },
  { path: '/observatory', title: /천체 관측/ },
  { path: '/earth', title: /우주에서 지구를 보다/ },
  { path: '/event', title: /사건의 지평선/ },
  { path: '/galaxy', title: /커밋 은하수/ },
  { path: '/missing', title: /찾을 수 없음/ },
]

// 모든 테스트의 공통 설정: 동작 줄이기(연출이 끝나기를 기다리지 않게), 한국어
test.use({ reducedMotion: 'reduce', locale: 'ko-KR' })

// 화면마다 테스트 두 개(어두운·밝은)를 만듭니다.
for (const { path, title } of PAGES) {
  test(`${path}: 제목, 언어, axe 검사`, async ({ page }) => {
    // 홈은 화면 전체 셰이더가 있어 가장 무겁습니다. GPU 없이(CPU로) 그리는 환경에서 여러 테스트가 함께 돌면
    // 통신이 잠잠해지기까지 30초를 넘길 수 있어, 홈만 제한 시간을 세 배로 둡니다.
    test.slow(path === '/', '홈은 셰이더 화면이라 부하가 높을 때 오래 걸립니다')
    await page.goto(path)
    await expect(page).toHaveTitle(title)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ko')
    // 화면마다 h1은 하나여야 합니다.
    await expect(page.locator('h1')).toHaveCount(1)
    // 지연 로딩이 끝나 화면이 다 채워진 뒤에 검사합니다.
    await page.waitForLoadState('networkidle')
    const results = await axe(page).analyze()
    expect(summarize(results)).toEqual([])
  })

  test(`${path}: 밝은 화면 axe 검사`, async ({ page }) => {
    test.slow(path === '/', '홈은 셰이더 화면이라 부하가 높을 때 오래 걸립니다')
    await page.goto(path)
    await page.getByRole('button', { name: '밝은 화면으로 전환' }).click()
    await page.waitForLoadState('networkidle')
    const results = await axe(page).analyze()
    expect(summarize(results)).toEqual([])
  })
}

// 키보드 사용자를 위한 "본문 바로가기" 링크: 첫 Tab에 나타나고, Enter를 누르면 본문(main)으로 초점이 갑니다.
test('본문 바로가기는 첫 탭에서 보이고 본문으로 초점을 옮긴다', async ({ page }) => {
  await page.goto('/catalog')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: '본문 바로가기' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
})

// 언어 전환이 <html lang>과 문서 제목에도 반영되는지(화면 낭독기가 올바른 언어로 읽게)
test('언어를 바꾸면 lang과 제목이 함께 바뀐다', async ({ page }) => {
  await page.goto('/control')
  await page.getByRole('button', { name: 'Switch to English' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page).toHaveTitle(/Control/)
})

// 카탈로그의 다른 보기 방식도 검사합니다.
test('/catalog?view=orbit: 궤도 분포도 axe 검사', async ({ page }) => {
  await page.goto('/catalog?view=orbit')
  await page.waitForLoadState('networkidle')
  const results = await axe(page).analyze()
  expect(summarize(results)).toEqual([])
})

test('/catalog?view=globe: 3D 궤도 axe 검사', async ({ page }) => {
  await page.goto('/catalog?view=globe')
  // 3D 장면(지연 로딩)이 준비되면 확대 단추가 켜집니다.
  await expect(page.getByRole('button', { name: '가까이' })).toBeEnabled()
  const results = await axe(page).analyze()
  expect(summarize(results)).toEqual([])
})

// 열려 있는 대화상자 상태도 검사합니다.
test('검색 팔레트 axe 검사', async ({ page }) => {
  await page.goto('/control')
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: '검색', exact: true }).click()
  await expect(page.getByRole('combobox', { name: '위성과 화면 검색' })).toBeFocused()
  const results = await axe(page).analyze()
  expect(summarize(results)).toEqual([])
})

test('일정 탭 axe 검사', async ({ page }) => {
  await page.goto('/control')
  await page.getByRole('tab', { name: '일정' }).click()
  await expect(page.locator('.schedule__row').first()).toBeVisible()
  const results = await axe(page).analyze()
  expect(summarize(results)).toEqual([])
})

// 홈의 진행 바는 스크롤해야 나타나므로, 그 구역으로 스크롤한 뒤 그 부분만(include) 검사합니다.
for (const theme of ['어두운', '밝은']) {
  test(`홈 진행 바와 관제·관측 구역 ${theme} 화면 axe 검사`, async ({ page }) => {
    await page.goto('/')
    if (theme === '밝은') await page.getByRole('button', { name: '밝은 화면으로 전환' }).click()
    await page.locator('#stop-axes').scrollIntoViewIfNeeded()
    await page.locator('#stop-axes').evaluate((node) => window.scrollTo(0, node.getBoundingClientRect().top + window.scrollY))
    await expect(page.locator('.progress')).toHaveClass(/progress--shown/)
    // 나타나는 전환(투명도)이 끝날 때까지 기다립니다.
    await expect.poll(() => page.locator('.progress').evaluate((node) => getComputedStyle(node).opacity)).toBe('1')
    const results = await axe(page).include('.progress').include('#stop-axes').analyze()
    expect(summarize(results)).toEqual([])
  })
}

// 위성 상세 대화상자 안의 도식(SVG)
test('위성 상세의 임무 도식 axe 검사', async ({ page }) => {
  await page.goto('/catalog')
  await page.getByRole('button', { name: /AEHF-1 .* 상세 정보/ }).click()
  await page.getByRole('dialog').getByText('실제 형상 아님').waitFor()
  const results = await axe(page).include('[role="dialog"]').analyze()
  expect(summarize(results)).toEqual([])
})
