// 화면 시각 회귀 테스트입니다. 화면마다 첫 모습을 찍어 기준 이미지와 비교합니다(데스크톱·모바일).

import { expect, test } from '@playwright/test'

import { freeze, masks, settle } from './freeze'

// 찍을 화면: 이름(기준 이미지 파일 이름)과 주소
const SCREENS = [
  { name: 'home', path: '/' },
  { name: 'control', path: '/control?sat=25544' },
  { name: 'catalog', path: '/catalog' },
  { name: 'catalog-detail', path: '/catalog?sat=25544' },
  { name: 'observatory', path: '/observatory' },
  { name: 'earth', path: '/earth' },
  { name: 'event', path: '/event' },
  { name: 'galaxy', path: '/galaxy' },
  { name: 'not-found', path: '/no-such-orbit' },
]

// 테스트마다 시각과 데이터를 고정합니다.
test.beforeEach(async ({ page }) => {
  await freeze(page)
})

for (const { name, path } of SCREENS) {
  test(`${name}: 첫 화면이 기준 이미지와 같다`, async ({ page }) => {
    await page.goto(path)
    await expect(page.locator('h1').first()).toBeAttached()
    await settle(page)
    // 기준 이미지와 비교합니다. 기준이 없으면(처음) 만들고 실패로 알립니다. 캔버스는 가립니다.
    await expect(page).toHaveScreenshot(`${name}.png`, { mask: masks(page) })
  })
}

// 화면 아래쪽에 있어 첫 화면에 안 찍히는 부분은 그 요소만 따로 찍습니다.
test('observatory-hazards: 우주 위협 패널(스냅샷)이 기준 이미지와 같다', async ({ page }) => {
  await page.goto('/observatory')
  const hazards = page.locator('.observatory__hazards')
  await hazards.scrollIntoViewIfNeeded()
  await expect(hazards.locator('.hazards__value').first()).toBeVisible()
  await expect(hazards.locator('.hazards__neo tbody tr').first()).toBeVisible()
  await settle(page)
  await expect(hazards).toHaveScreenshot('observatory-hazards.png', { mask: masks(page) })
})

test('control-passes: 통과 예측 표가 기준 이미지와 같다', async ({ page }) => {
  await page.goto('/control?sat=25544')
  await page.getByRole('tab', { name: '통과 예측' }).click()
  const table = page.getByRole('table').filter({ hasText: '24시간 이내 통과' })
  await expect(table.locator('tbody tr').first()).toBeVisible()
  await settle(page)
  await expect(table).toHaveScreenshot('control-passes.png')
})
