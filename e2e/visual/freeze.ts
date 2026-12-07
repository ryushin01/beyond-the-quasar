// 시각 회귀 테스트의 공통 도우미입니다. 찍을 때마다 같은 화면이 나오도록 시각과 데이터를 고정합니다.

import type { Page } from '@playwright/test'

// 고정 사본 데이터(JSON을 그대로 가져옴)
import commits from './fixtures/commits-snapshot.json' with { type: 'json' }
import neo from './fixtures/neo-snapshot.json' with { type: 'json' }
import spaceWeather from './fixtures/space-weather-snapshot.json' with { type: 'json' }
import tle from './fixtures/tle-snapshot.json' with { type: 'json' }

// 기준 이미지를 찍은 고정 시각(UTC). 위성 위치·통과 예측·달 위상·일정이 모두 이 시각으로 계산됩니다.
export const FROZEN_AT = new Date('2026-11-27T12:00:00Z')

// 파일 이름 → 고정 사본
const FIXTURES: Record<string, unknown> = {
  'tle-snapshot.json': tle,
  'commits-snapshot.json': commits,
  'neo-snapshot.json': neo,
  'space-weather-snapshot.json': spaceWeather,
}

// 화면을 매번 같게 만듭니다. 주간 스냅샷 갱신(refresh-tle.yml)으로 기준 이미지가 깨지지 않게 데이터를 고정 사본으로 바꾸고,
// 시각을 멈추고, 밖으로 나가는 요청(NOAA)은 끊어 우주 기상도 스냅샷으로 보이게 합니다.
export async function freeze(page: Page): Promise<void> {
  await page.clock.setFixedTime(FROZEN_AT)
  await page.context().route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.hostname !== 'localhost') return route.abort('internetdisconnected')
    // 주소의 마지막 조각(파일 이름)이 고정 사본에 있으면 그것으로 답하고, 아니면 원래대로 둡니다.
    const fixture = FIXTURES[url.pathname.split('/').at(-1) ?? '']
    return fixture ? route.fulfill({ json: fixture }) : route.fallback()
  })
}

// 매 프레임 바뀌는 캔버스(WebGL 셰이더·three.js·2D 그림)는 가리고 찍습니다.
export const masks = (page: Page) => [page.locator('canvas')]

// 글꼴·이미지가 다 받아지고 배치가 멈출 때까지 기다립니다.
export async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle')
  // 글꼴 CSS는 화면을 그린 뒤 따로 받으므로(main.ts), 받는 중인 글꼴이 하나도 없을 때까지 기다립니다.
  await page.waitForFunction(() => [...document.fonts].every((font) => font.status !== 'loading'), undefined, { timeout: 20_000 })
  // 글꼴 준비 → 이미지 디코딩 → 두 프레임 그리기를 기다립니다.
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((image) => (image.complete ? null : image.decode().catch(() => null))))
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
  // 그 사이 새로 받기 시작한 글꼴이 있을 수 있어 한 번 더 확인합니다.
  await page.waitForFunction(() => [...document.fonts].every((font) => font.status !== 'loading'), undefined, { timeout: 20_000 })
}
