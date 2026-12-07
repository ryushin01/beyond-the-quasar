// 보안 E2E 검사입니다. 운영(Cloudflare Pages)과 같은 보안 헤더를 로컬 미리보기 응답에 입혀, 화면을 돌며 CSP 위반이 없는지 확인합니다.
// CSP(Content-Security-Policy)는 "이 페이지가 어디에서 스크립트·이미지 등을 받아도 되는지" 정하는 허용 목록입니다.
// 헤더는 public/_headers의 /* 규칙에서 읽으므로, 규칙을 바꾸면 이 테스트가 바로 그 규칙으로 검사합니다.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, test } from '@playwright/test'

// _headers 파일을 읽어, 모든 경로(/*)에 적용되는 묶음에서 CSP 값을 꺼냅니다.
// 파일은 "경로 줄 + 들여쓴 헤더 줄들"의 묶음이라, 들여쓰지 않은 줄 앞에서 나눕니다.
const headersFile = readFileSync(join(process.cwd(), 'public/_headers'), 'utf8')
const allPaths = headersFile.split(/\n(?=\S)/).find((block) => block.startsWith('/*'))!
const csp = allPaths
  .split('\n')
  .map((line) => line.trim())
  .find((line) => line.startsWith('Content-Security-Policy:'))!
  .slice('Content-Security-Policy:'.length)
  .trim()

test.use({ locale: 'ko-KR' })

// 모든 테스트 앞에서
test.beforeEach(async ({ page }) => {
  // HTML 응답에만 CSP 헤더를 붙입니다(브라우저는 문서의 CSP를 그 문서가 받는 모든 것에 적용).
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.continue()
    const response = await route.fetch()
    await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': csp } })
  })
  // 페이지 안에서 CSP 위반 이벤트를 모아 둡니다.
  await page.addInitScript(() => {
    const store: string[] = []
    ;(window as unknown as { __cspViolations: string[] }).__cspViolations = store
    document.addEventListener('securitypolicyviolation', (event) => store.push(`${event.violatedDirective} ${event.blockedURI}`))
  })
})

// 모아 둔 위반 목록을 꺼냅니다.
const violations = (page: import('@playwright/test').Page) =>
  page.evaluate(() => (window as unknown as { __cspViolations: string[] }).__cspViolations)

// 모든 화면을 돌며 위반이 없는지 보고, 외부 요청·대화상자·알림처럼 CSP에 걸리기 쉬운 조작도 해 봅니다.
test('운영 CSP에서 화면과 주요 조작이 위반 없이 동작한다', async ({ page }) => {
  test.setTimeout(90_000)
  for (const path of ['/', '/control', '/catalog?view=globe', '/observatory', '/earth', '/event', '/galaxy', '/missing']) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    expect(await violations(page), path).toEqual([])
  }
  // 우주 위협 패널: 브라우저가 NOAA로 직접 요청합니다(CSP connect-src 확인, 응답은 고정 값).
  await page.route('https://services.swpc.noaa.gov/**', (route) =>
    route.fulfill({
      json: route.request().url().includes('scales')
        ? { '0': { DateStamp: '2026-11-16', TimeStamp: '00:00:00', R: { Scale: '0' }, S: { Scale: '0' }, G: { Scale: '0' } } }
        : [{ time_tag: '2026-11-16T00:00:00', Kp: 1 }],
    }),
  )
  await page.goto('/observatory')
  await page.locator('.observatory__hazards').scrollIntoViewIfNeeded()
  await expect(page.locator('.hazards__value').first()).toBeVisible()
  expect(await violations(page)).toEqual([])
  // 검색 팔레트(대화상자)·알림·셀렉트
  await page.goto('/control')
  await page.getByRole('button', { name: /검색/ }).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('tab', { name: '명령' }).click()
  await page.getByRole('button', { name: '명령 전송' }).click()
  await expect(page.locator('.q-notification')).toBeVisible()
  expect(await violations(page)).toEqual([])
})

// 헤더 규칙 자체도 확인합니다: 앱에는 CSP와 권한 정책이 있고, Histoire 문서(/histoire/*)에서는 그 헤더들을 뺍니다.
test('보안 헤더 규칙: 앱에는 CSP·Permissions-Policy, Histoire 문서는 제외', () => {
  // 그 경로의 묶음에서 헤더 줄만 꺼냅니다.
  const block = (path: string) =>
    headersFile
      .split(/\n(?=\S)/)
      .find((b) => b.startsWith(`${path}\n`))!
      .split('\n')
      .slice(1)
      .map((line) => line.trim())
      .filter(Boolean)
  expect(csp).toContain("script-src 'self'")
  expect(csp).toContain("frame-ancestors 'none'")
  expect(allPaths).toContain('Permissions-Policy: camera=(), microphone=(), geolocation=(self)')
  expect(block('/histoire/*')).toEqual(['! Content-Security-Policy', '! Permissions-Policy', '! Cross-Origin-Opener-Policy'])
})
