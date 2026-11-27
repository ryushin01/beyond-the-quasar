import { expect, test } from '@playwright/test'

import { freeze, masks, settle } from './freeze'

const SCREENS = [
  { name: 'home', path: '/' },
  { name: 'control', path: '/control?sat=25544' },
  { name: 'catalog', path: '/catalog' },
  { name: 'catalog-detail', path: '/catalog?sat=25544' },
  { name: 'observatory', path: '/observatory' },
  { name: 'earth', path: '/earth' },
  { name: 'event', path: '/event' },
  { name: 'not-found', path: '/no-such-orbit' },
]

test.beforeEach(async ({ page }) => {
  await freeze(page)
})

for (const { name, path } of SCREENS) {
  test(`${name}: 첫 화면이 기준 이미지와 같다`, async ({ page }) => {
    await page.goto(path)
    await expect(page.locator('h1').first()).toBeAttached()
    await settle(page)
    await expect(page).toHaveScreenshot(`${name}.png`, { mask: masks(page) })
  })
}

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
