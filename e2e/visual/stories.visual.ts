// Histoire 스토리 시각 회귀 테스트입니다. 컴포넌트 문서의 모든 스토리·변형을 하나씩 찍어 기준 이미지와 비교합니다.

import { readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'

import { freeze, masks, settle } from './freeze'

// Histoire가 만든 스토리 목록의 모양
interface StoryIndex {
  stories: { id: string; title: string; variants: { id: string; title: string }[] }[]
}

// bun run story:build가 만든 목록에서 모든 스토리·변형을 찾습니다(스토리를 더하면 기준 이미지도 함께 만들어야 합니다).
const index: StoryIndex = JSON.parse(readFileSync(new URL('../../.histoire/dist/histoire.json', import.meta.url), 'utf8'))

// 스토리마다 큰 Histoire 번들을 새로 받으므로 한 테스트의 시간을 넉넉히 둡니다.
test.describe.configure({ timeout: 90_000 })

test.beforeEach(async ({ page }) => {
  await freeze(page)
})

// 계속 움직이는 것이 본체인 스토리(WebGL 셰이더·three.js·회전 도식·전환 연출)는 캔버스를 가리면 남는 것이 없거나 멈출 수 없어 뺍니다.
// 이 화면들은 Cypress 컴포넌트 테스트(셰이더 컴파일·그리기)와 E2E가 봅니다.
const MOVING =
  /satelliteglyph-story-vue-1$|earthstage|earthpage|eventstage|eventpage|quasarfield|orbitglobe|routeshutter|homehero|preloader|constellationsky/

for (const story of index.stories) {
  for (const variant of story.variants.filter((item) => !MOVING.test(item.id))) {
    test(`${story.title} · ${variant.title}`, async ({ page }) => {
      // 스토리 하나만 그리는 샌드박스 주소로 엽니다.
      await page.goto(`/__sandbox.html?storyId=${encodeURIComponent(story.id)}&variantId=${encodeURIComponent(variant.id)}`)
      // 샌드박스는 Histoire 번들(약 15 MB)을 받은 뒤 #app에 스토리를 그립니다.
      await expect(page.locator('#app > *').first()).toBeAttached({ timeout: 30_000 })
      await settle(page)
      await expect(page).toHaveScreenshot(`${variant.id}.png`, { mask: masks(page) })
    })
  }
}
