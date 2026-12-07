// 화면 흐름 E2E 검사입니다. 빌드한 앱을 실제 브라우저로 열어, 사용자가 하는 조작을 그대로 따라 합니다.
// 요소는 되도록 역할과 이름(getByRole)으로 찾습니다. 화면 낭독기 사용자가 만나는 이름과 같아서, 접근 가능한 이름이 깨지면 테스트도 깨집니다.

import { expect, test } from '@playwright/test'

// 기본 설정: 동작 줄이기(연출이 끝나기를 기다리지 않게), 한국어. 연출을 봐야 하는 묶음만 따로 켭니다.
test.use({ reducedMotion: 'reduce', locale: 'ko-KR' })

test.describe('위성 관제', () => {
  test('군사 필터로 좁히고 위성을 추적하면 원격 측정이 바뀐다', async ({ page }) => {
    await page.goto('/control')
    const roster = page.getByRole('region', { name: '위성 목록' })
    await roster.getByRole('button', { name: /^군사/ }).click()
    await roster.getByLabel('위성 검색').fill('AEHF-1')
    // 검색어 입력에는 지연(디바운스)이 있습니다. 그 지연이 끝나 목록이 한 줄로 줄어든 뒤 누릅니다.
    await expect(roster.locator('.roster__item')).toHaveCount(1)
    const item = roster.locator('.roster__item')
    await item.click()
    await expect(item).toHaveAttribute('aria-pressed', 'true')
    const telemetry = page.getByRole('region', { name: '원격 측정' })
    await expect(telemetry).toContainText('AEHF-1 (USA 214)')
    await expect(telemetry).toContainText('군 위성통신')
  })

  // 캔버스 지도는 화면 낭독기가 읽을 수 없으므로 role="img"와 글 요약(위성 몇 기)을 줍니다.
  test('지도는 글 요약을 제공하고 지구본으로 바꿀 수 있다', async ({ page }) => {
    await page.goto('/control')
    await expect(page.getByRole('img', { name: /위성 \d+기를 표시/ })).toBeVisible()
    const globe = page.getByRole('button', { name: '지구본' })
    await globe.click()
    await expect(globe).toHaveAttribute('aria-pressed', 'true')
  })

  test('명령을 두 번 눌러도 한 번만 기록하고 안전 모드는 확인을 거친다', async ({ page }) => {
    await page.goto('/control')
    await page.getByRole('tab', { name: '명령' }).click()
    await expect(page.getByText('실제 위성으로 전송되지 않습니다')).toBeVisible()
    const send = page.getByRole('button', { name: '명령 전송' })
    // 빠르게 두 번 눌러도 기록은 한 줄이어야 합니다(1.5초 뒤에도 그대로인지 다시 확인).
    await send.dblclick()
    const log = page.locator('.uplink__entry')
    await expect(log).toHaveCount(1, { timeout: 5000 })
    await page.waitForTimeout(1500)
    await expect(log).toHaveCount(1)

    // 위험한 명령(안전 모드)은 확인 대화상자를 거치고, 취소하면 기록되지 않습니다.
    await page.getByRole('combobox', { name: '명령' }).click()
    await page.getByRole('option', { name: '안전 모드' }).click()
    await send.click()
    await expect(page.getByRole('dialog', { name: '안전 모드 명령을 전송할까요?' })).toBeVisible()
    await page.getByRole('button', { name: '취소' }).click()
    await expect(log).toHaveCount(1)
  })

  // 시뮬레이션 시계: 배속을 올리면 "가상 시각" 표시가 붙고, 복귀 단추로 실시간이 됩니다.
  test('배속을 올리면 가상 시각으로 표시되고 실시간으로 돌아온다', async ({ page }) => {
    await page.goto('/control')
    await page.getByRole('button', { name: '배속 600×' }).click()
    await expect(page.getByText('가상 시각')).toBeVisible()
    await page.getByRole('button', { name: '실시간으로 복귀' }).click()
    await expect(page.getByText('실시간', { exact: true })).toBeVisible()
  })

  test('통과 예측과 근접 위성은 웹 워커가 계산해 표로 보여 준다', async ({ page }) => {
    // 궤도 계산 워커가 만들어지는지(계산을 화면을 그리는 스레드 밖에서 하는지) 기다립니다.
    const worker = page.waitForEvent('worker', (item) => item.url().includes('orbit.worker'))
    // 국제우주정거장은 하루에 여러 번 대전 상공을 지납니다.
    await page.goto('/control?sat=25544')
    await worker
    // 제목 줄 + 통과가 한 줄 이상
    await expect(page.getByRole('tabpanel', { name: '통과 예측' }).getByRole('row').nth(1)).toBeVisible()
    await page.getByRole('tab', { name: '근접' }).click()
    // 제목 줄 + 가까운 위성 8기
    await expect(page.getByRole('tabpanel', { name: '근접' }).getByRole('row')).toHaveCount(9)
  })
})

test.describe('위성 카탈로그', () => {
  test('홈의 분류 링크로 들어오면 그 분류만 보이고 상세에서 관제로 이어진다', async ({ page }) => {
    await page.goto('/catalog?category=military')
    // 궤도 데이터가 오래되면 앞에 경고(status)가 하나 더 붙으므로, 개수 안내만 집습니다.
    const count = page.getByRole('status').filter({ hasText: /기 표시/ })
    await expect(count).toHaveText(/\d+기 표시/)
    await page.getByRole('button', { name: /SBIRS GEO-1 .* 상세 정보/ }).click()
    const dialog = page.getByRole('dialog', { name: '위성 정보' })
    await expect(dialog).toContainText('미사일 조기경보')
    await expect(dialog).toContainText('NORAD 번호')
    // 상세에서 관제 화면으로 넘어가면 그 위성이 추적 대상이 됩니다.
    await dialog.getByRole('button', { name: '관제 화면에서 추적' }).click()
    await expect(page).toHaveURL(/\/control/)
    await expect(page.getByRole('region', { name: '원격 측정' })).toContainText('SBIRS GEO-1')
  })

  test('첫 화면 아래 숫자 요약을 보여 주고, 아래 보기 막대로 궤도 분포로 바꾼다', async ({ page }) => {
    await page.goto('/catalog')
    const stats = page.getByRole('region', { name: '공개 카탈로그 기준' })
    await expect(stats).toContainText('추적 위성')
    // 추적 위성 수는 스냅샷에 따라 달라지므로 "백몇십"이라는 범위로만 확인합니다.
    await expect(stats.locator('dd').first()).toHaveText(/^1\d\d$/)
    const views = page.getByRole('group', { name: '보기 방식' })
    await expect(views.getByRole('button', { name: '플레이트' })).toHaveAttribute('aria-pressed', 'true')
    await views.getByRole('button', { name: '궤도 분포' }).click()
    // 보기 방식은 주소에도 남습니다(공유·새로 고침에 유지).
    await expect(page).toHaveURL(/view=orbit/)
    await expect(views.getByRole('button', { name: '궤도 분포' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('임무 타일로 거르면 그 임무의 위성만 남는다', async ({ page }) => {
    await page.goto('/catalog')
    const filters = page.getByRole('complementary', { name: '필터' })
    await filters.getByRole('button', { name: /^유인 우주정거장/ }).click()
    await expect(filters.getByRole('button', { name: /^유인 우주정거장/ })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('status').filter({ hasText: /기 표시/ })).toHaveText(/^[1-9]기 표시/)
    await expect(page.getByRole('button', { name: /ISS \(ZARYA\) 상세 정보/ })).toBeVisible()
  })

  test('조건에 맞는 위성이 없으면 안내하고 초기화할 수 있다', async ({ page }) => {
    await page.goto('/catalog')
    await page.getByLabel('위성 검색').fill('존재하지않는위성')
    await expect(page.getByText('조건에 맞는 위성이 없습니다')).toBeVisible()
    await page.getByRole('button', { name: '필터 초기화' }).click()
    await expect(page.getByRole('status').filter({ hasText: /기 표시/ })).toHaveText(/1\d\d기 표시/)
  })
})

test.describe('천체 관측', () => {
  // 관측 일지: 빈 기록은 막고, 저장한 기록은 새로 고침해도 남습니다(localStorage).
  test('대상을 고르면 차트가 바뀌고 일지를 저장한다', async ({ page }) => {
    await page.goto('/observatory')
    await page.getByRole('button', { name: /M45 Pleiades/ }).click()
    await expect(page.getByRole('heading', { name: /고도 곡선 · M45/ })).toBeVisible()

    await page.getByRole('button', { name: '일지 저장' }).click()
    await expect(page.getByText('기록을 입력해 주세요.')).toBeVisible()
    await page.getByLabel('기록').fill('구름 없음')
    await page.getByRole('button', { name: '일지 저장' }).click()
    await expect(page.locator('.log__entry')).toContainText('구름 없음')
    await page.reload()
    await expect(page.locator('.log__entry')).toContainText('구름 없음')
  })

  // 관측지를 바꾸면 뜨고 지는 시각이 다시 계산되어 달라집니다.
  // 화각 시뮬레이터: 안드로메다은하(약 3°)는 기본 장비(1000mm, 풀프레임: 약 2°)의 화면을 넘치고, 초점거리를 줄이면 들어옵니다.
  test('화각 시뮬레이터는 고른 대상이 화면에 차는 정도를 알리고 초점거리를 바꾸면 다시 계산한다', async ({ page }) => {
    await page.goto('/observatory')
    await page.getByRole('button', { name: /M31 Andromeda/ }).click()
    const panel = page.getByRole('region', { name: /화각 시뮬레이터 · M31/ })
    await panel.scrollIntoViewIfNeeded()
    await expect(panel.getByRole('img', { name: /M31 Andromeda 화각 미리보기/ })).toBeVisible()
    await expect(panel).toContainText('화면을 넘칩니다')
    await panel.getByLabel('망원경 초점거리').fill('400')
    await expect(panel).toContainText('5.15° × 3.44°')
    await expect(panel).toContainText('화면에 알맞게 담깁니다')
    // 설정은 새로 고침해도 남습니다.
    await page.reload()
    await expect(page.getByLabel('망원경 초점거리')).toHaveValue('400')
  })

  test('하늘 지도는 지나가는 저궤도 위성의 궤적을 그리고, 위성 표시를 끄면 범례와 함께 지운다', async ({ page }) => {
    await page.goto('/observatory')
    const tracks = page.locator('.dome__track')
    const legend = page.getByText('실선: 지나온 길 · 점선: 갈 길(저궤도 위성)')
    await expect(legend).toBeVisible()
    // 저궤도 위성 약 70기 가운데 지금 지나가는 것이 없을 수도 있으므로, 없으면 시각을 한 시간씩 옮겨 가며 찾습니다.
    await expect
      .poll(async () => {
        const count = await tracks.count()
        if (count === 0) await page.getByRole('slider', { name: '관측 시각' }).press('ArrowRight')
        return count
      })
      .toBeGreaterThan(0)
    // 궤적 하나는 지나온 길과 갈 길, 두 선입니다.
    await expect(tracks.first().locator('path')).toHaveCount(2)
    await page.getByRole('button', { name: '위성 표시' }).click()
    await expect(tracks).toHaveCount(0)
    await expect(legend).toBeHidden()
  })

  test('관측지를 바꾸면 브리핑이 다시 계산된다', async ({ page }) => {
    await page.goto('/observatory')
    const before = await page.locator('.brief__time').first().textContent()
    await page.getByRole('combobox', { name: '관측지' }).click()
    await page.getByRole('option', { name: '아타카마' }).click()
    await expect(page.locator('.brief__time').first()).not.toHaveText(before ?? '')
  })
})

// 화면 전환 연출(격자 막)을 보는 묶음이라 연출을 켭니다.
test.describe('화면 이동', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('격자 전환을 지나 새 화면에 도착하면 본문으로 초점이 옮겨진다', async ({ page, isMobile }) => {
    test.skip(isMobile, '모바일은 메뉴 시험에서 다룹니다')
    await page.goto('/catalog')
    await page.getByRole('navigation', { name: '주요 메뉴' }).getByRole('link', { name: '천체 관측' }).click()
    await expect(page).toHaveURL(/observatory/)
    await expect(page.getByRole('heading', { level: 1, name: '천체 관측' })).toBeVisible()
    // 화면이 바뀌면 초점을 본문으로 옮깁니다(키보드·화면 낭독기 사용자가 새 화면의 처음부터 읽게).
    await expect(page.locator('main')).toBeFocused()
  })

  test('전환 막이 걷혀 새 화면을 누를 수 있고, 뒤로 가면 이전 스크롤 위치로 돌아온다', async ({ page, isMobile }) => {
    test.skip(isMobile, '모바일은 메뉴 시험에서 다룹니다')
    await page.goto('/catalog')
    await page.getByRole('button', { name: /AEHF-1 .* 상세 정보/ }).waitFor()
    await page.evaluate(() => window.scrollTo(0, 900))
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(800)
    // 지금 스크롤 위치를 기억해 두었다가, 뒤로 가기로 돌아왔을 때 비교합니다.
    const savedTop = await page.evaluate(() => window.scrollY)
    await page.getByRole('navigation', { name: '주요 메뉴' }).getByRole('link', { name: '위성 관제' }).click()
    await expect(page).toHaveURL(/control/)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
    // 초점은 막이 걷히기 직전에 옮겨지므로, 그 뒤 모든 기둥이 접혔는지(세로 배율이 0에 가까운지) 확인합니다.
    // 막이 남아 있으면 새 화면을 누를 수 없습니다.
    await expect(page.locator('main')).toBeFocused()
    await expect
      .poll(
        () =>
          page.evaluate(() =>
            Math.max(
              ...[...document.querySelectorAll('.shutter__col')].map((column) => new DOMMatrix(getComputedStyle(column).transform).d),
            ),
          ),
        { timeout: 8000 },
      )
      .toBeLessThan(0.01)
    // 뒤로 가면 이전 스크롤 위치(±5px)로 돌아옵니다.
    await page.goBack()
    await expect(page).toHaveURL(/catalog/)
    await expect
      .poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - savedTop), { timeout: 8000 })
      .toBeLessThanOrEqual(5)
  })

  test('모바일 메뉴는 대화상자로 열리고 링크로 이동한다', async ({ page, isMobile }) => {
    test.skip(!isMobile, '모바일 전용')
    await page.goto('/catalog')
    await page.getByRole('button', { name: '메뉴 열기' }).click()
    await page.getByRole('dialog', { name: '주요 메뉴' }).getByRole('link', { name: '위성 관제' }).click()
    await expect(page).toHaveURL(/control/)
  })
})

test.describe('임무 도구', () => {
  test('검색 팔레트를 단축키로 열어 위성을 찾으면 추적하고 주소에 남는다', async ({ page }) => {
    await page.goto('/')
    // 검색 팔레트는 어느 화면에서나 Ctrl+K로 엽니다.
    await page.keyboard.press('Control+k')
    const input = page.getByRole('combobox', { name: '위성과 화면 검색' })
    await expect(input).toBeFocused()
    await input.fill('AEHF-1')
    await expect(page.getByRole('option', { name: /AEHF-1/ })).toHaveAttribute('aria-selected', 'true')
    await input.press('Enter')
    // 고른 위성의 번호(NORAD ID)가 주소에 남습니다.
    await expect(page).toHaveURL(/\/control\?sat=36868/)
    await expect(page.getByRole('region', { name: '원격 측정' })).toContainText('AEHF-1 (USA 214)')
  })

  test('관제 주소의 위성 번호로 바로 추적하고 없는 번호는 고친다', async ({ page }) => {
    await page.goto('/control?sat=36868')
    await expect(page.getByRole('region', { name: '원격 측정' })).toContainText('AEHF-1 (USA 214)')
    // 카탈로그에 없는 번호는 기본 위성으로 고쳐 씁니다(주소로 들어온 값은 믿지 않고 거름).
    await page.goto('/control?sat=1')
    await expect(page).toHaveURL(/sat=36868/)
  })

  test('카탈로그 필터가 주소에 남고 새로고침해도 유지되며 상세도 링크로 열린다', async ({ page }) => {
    await page.goto('/catalog')
    await page.getByRole('button', { name: /^군사/ }).first().click()
    await expect(page).toHaveURL(/category=military/)
    // 새로 고침 전의 개수를 적어 두고, 새로 고침 뒤에도 같은지 봅니다.
    const count = await page.locator('.gallery__item').count()
    await page.reload()
    await expect(page.getByRole('button', { name: /^군사/ }).first()).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.gallery__item')).toHaveCount(count)
    await page.goto('/catalog?sat=25544')
    await expect(page.getByRole('dialog').getByRole('heading', { name: /ISS/ })).toBeVisible()
    // 상세를 닫으면 주소에서 위성 번호가 빠집니다.
    await page.keyboard.press('Escape')
    await expect(page).not.toHaveURL(/sat=/)
  })

  test('관심 위성은 새로고침 뒤에도 남고 일정 탭에 함께 나온다', async ({ page }) => {
    await page.goto('/control?sat=25544')
    await page.getByRole('button', { name: 'AEHF-1 (USA 214) 관심 위성 표시' }).click()
    await page.reload()
    await expect(page.getByRole('button', { name: 'AEHF-1 (USA 214) 관심 위성 표시' })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('tab', { name: '일정' }).click()
    // 일정 탭에는 추적 중인 위성과 관심 위성이 함께 나옵니다.
    await expect(page.locator('.schedule__row')).toHaveCount(2)
  })

  test('궤도 분포도는 글 요약을 제공하고 점을 누르면 상세를 연다', async ({ page }) => {
    await page.goto('/catalog?view=orbit')
    const chart = page.getByRole('img', { name: /궤도 분포도/ })
    await expect(chart).toBeVisible()
    await expect(page.locator('.gallery')).toHaveCount(0)
    const mark = page.locator('.scatter__mark').first()
    // force: 점이 서로 겹쳐 있어도 그 점에 눌림을 보냅니다.
    await mark.click({ force: true })
    await expect(page).toHaveURL(/sat=\d+/)
    await expect(page.getByRole('dialog')).toBeVisible()
  })

  test('3D 궤도는 WebGL로 지구와 궤도를 그리고, 버튼으로 돌리고 확대한다', async ({ page }) => {
    await page.goto('/catalog?view=globe')
    const canvas = page.getByRole('img', { name: /3D 궤도/ })
    await expect(canvas).toBeVisible()
    await expect(page.locator('.gallery')).toHaveCount(0)
    const zoomIn = page.getByRole('button', { name: '가까이' })
    await expect(zoomIn).toBeEnabled()
    // WebGL 그림은 요소로 확인할 수 없으므로, 조작 전후의 화면을 찍어 달라졌는지로 확인합니다.
    const before = await canvas.screenshot()
    await zoomIn.click()
    await page.getByRole('button', { name: '오른쪽으로 돌리기' }).click()
    // 큰 WebGL 화면은 한 장을 찍는 데 몇 초가 걸릴 수 있어 넉넉히 기다립니다.
    await expect.poll(async () => Buffer.compare(before, await canvas.screenshot()), { timeout: 20_000 }).not.toBe(0)
    // 플레이트 보기(기본값)로 돌아가면 주소에서 view가 빠집니다.
    await page.getByRole('button', { name: '플레이트' }).click()
    await expect(page).not.toHaveURL(/view=/)
  })
})

test.describe('홈 진행 바', () => {
  test.use({ reducedMotion: 'reduce', locale: 'ko-KR' })

  test('첫 화면에서는 숨어 있고, 구역에 들어오면 현재 위치를 표시하며 링크로 이동한다', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: '홈 구역 진행' })
    // 첫 화면에서는 진행 바를 숨깁니다.
    await expect(nav).not.toHaveClass(/progress--shown/)

    await page.locator('#stop-assets').scrollIntoViewIfNeeded()
    await expect(nav).toHaveClass(/progress--shown/)
    await expect(nav.locator('[aria-current="location"]')).toHaveCount(1)

    // 진행 바의 링크를 누르면 그 구역으로 스크롤하고 초점도 옮깁니다.
    await nav.getByRole('link', { name: '상황판' }).click()
    await expect(page.locator('#stop-board')).toBeFocused()
    await expect.poll(() => page.locator('#stop-board').evaluate((node) => Math.abs(node.getBoundingClientRect().top))).toBeLessThan(5)
    await expect(nav.getByRole('link', { name: '상황판' })).toHaveAttribute('aria-current', 'location')
  })

  // 숨겨진 상태에서도 키보드 초점이 들어오면 보여야 합니다(보이지 않는 요소에 초점이 가면 안 됨).
  test('키보드로 들어오면 첫 화면에서도 보인다', async ({ page }) => {
    await page.goto('/')
    const link = page.getByRole('navigation', { name: '홈 구역 진행' }).getByRole('link').first()
    await link.focus()
    await expect(link).toBeVisible()
    await expect.poll(() => page.locator('.progress').evaluate((node) => getComputedStyle(node).opacity)).toBe('1')
  })
})

test.describe('홈 진행 바와 모션', () => {
  test.use({ reducedMotion: 'no-preference', locale: 'ko-KR' })

  // 스크롤 연출이 화면을 붙잡는(pin) 구역은 문서 높이가 늘어나 위치 계산이 어렵습니다. 그래도 정확히 가는지 봅니다.
  test('화면을 붙잡는 구역으로도 정확히 이동한다', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: '홈 구역 진행' })
    await page.locator('#stop-systems').evaluate((node) => window.scrollTo(0, node.getBoundingClientRect().top + window.scrollY))
    await expect(nav).toHaveClass(/progress--shown/)

    await nav.getByRole('link', { name: '궤도 자산' }).click()
    await expect(page.locator('#stop-assets')).toBeFocused()
    await expect
      .poll(() => page.locator('#stop-assets').evaluate((node) => Math.abs(node.getBoundingClientRect().top)), { timeout: 5000 })
      .toBeLessThan(5)
    await expect(nav.getByRole('link', { name: '궤도 자산' })).toHaveAttribute('aria-current', 'location')
  })
})

test.describe('스크롤 연출(모션 켬)', () => {
  test.use({ reducedMotion: 'no-preference', locale: 'ko-KR' })
  // 셰이더·고정 구역이 있는 무거운 화면이라, 동시에 여러 테스트가 돌 때도 버티게 넉넉히 기다립니다.
  test.describe.configure({ timeout: 90_000 })
  test.beforeEach(async ({ page }) => {
    // 프리로더는 건너뜁니다(이미 본 것으로 표시).
    await page.addInitScript(() => sessionStorage.setItem('btq:intro-seen', '1'))
    // 스크롤 연출만 확인하므로 WebGL을 막아 셰이더 대신 정적 대체 화면으로 돌립니다.
    // GPU가 있는 로컬에서 여러 창이 동시에 무거운 셰이더를 그리면 메인 스레드가 막혀 시간이 초과되므로, GPU가 없는 CI와 같은 조건으로 맞춥니다.
    // 방법: canvas.getContext를 바꿔 치워, 'webgl'을 달라고 하면 null(지원 안 함)을 돌려줍니다.
    await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext as unknown as (
        this: HTMLCanvasElement,
        type: string,
        ...args: unknown[]
      ) => RenderingContext | null
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        configurable: true,
        value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
          return type.includes('webgl') ? null : getContext.call(this, type, ...args)
        },
      })
    })
  })

  // 도우미: 요소의 투명도, 요소를 화면 맨 위(+여유)로 스크롤
  const opacity = (locator: import('@playwright/test').Locator) => locator.evaluate((node) => Number(getComputedStyle(node).opacity))
  const scrollToTop = (locator: import('@playwright/test').Locator, offset = 0) =>
    locator.evaluate((node, extra) => window.scrollTo(0, node.getBoundingClientRect().top + window.scrollY + extra), offset)

  test('홈 구역을 지나가면 숨어 있던 내용이 모두 드러난다', async ({ page }) => {
    test.setTimeout(60_000)
    await page.goto('/')
    // 바닥글 큰 글자가 세로로 밀려 있는 양(변환 행렬의 m42 = translateY)
    const footerShift = () =>
      page
        .locator('.footer__letter')
        .first()
        .evaluate((node) => new DOMMatrixReadOnly(getComputedStyle(node).transform).m42)
    // 연출이 실제로 걸려 있는지: 스크롤하기 전에는 아래 구역의 내용이 숨어 있습니다.
    await expect.poll(() => opacity(page.locator('.manifesto__word').last()), { timeout: 15_000 }).toBeLessThan(0.5)
    await expect.poll(() => opacity(page.locator('.board__tile').last()), { timeout: 15_000 }).toBeLessThan(0.01)
    await expect.poll(footerShift, { timeout: 15_000 }).toBeGreaterThan(10)
    // 선언문: 화면을 붙잡은 채 낱말이 차례로 밝아집니다. 붙잡는 구간(220%)을 지나면 마지막 낱말까지 밝습니다.
    const manifesto = page.locator('#manifesto')
    await scrollToTop(manifesto)
    await page.evaluate(() => window.scrollBy(0, window.innerHeight * 2.3))
    await expect.poll(() => opacity(page.locator('.manifesto__word').last()), { timeout: 15_000 }).toBeGreaterThan(0.99)
    // 시스템 목록·실시간 현황판: 화면에 들어오면 아래에서 올라오며 나타납니다.
    for (const selector of ['.systems__row', '.board__tile']) {
      await scrollToTop(page.locator(selector).first(), -200)
      await expect.poll(() => opacity(page.locator(selector).last()), { timeout: 15_000 }).toBeGreaterThan(0.99)
    }
    // 바닥글의 큰 글자가 제자리로 올라옵니다.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await expect.poll(footerShift, { timeout: 15_000 }).toBeCloseTo(0, 0)
  })

  test('이벤트 화면의 글은 스크롤하면 드러난다', async ({ page }) => {
    await page.goto('/event')
    // 연출이 실제로 걸려 있는지: 첫 화면에서 먼 '지평선' 제목은 스크롤하기 전에는 숨어 있습니다
    // (바로 아래 '일정' 제목은 글꼴을 받기 전 높이로 계산되면 먼저 드러날 수 있어 기준으로 쓰지 않음).
    await expect.poll(() => opacity(page.locator('#event-horizon-title')), { timeout: 15_000 }).toBeLessThan(0.01)
    const heading = page.locator('#event-calendar-title')
    await scrollToTop(heading, -300)
    await expect.poll(() => opacity(heading), { timeout: 15_000 }).toBeGreaterThan(0.99)
    // 좁은 화면에서는 일정 칸이 세로로 쌓이므로 마지막 칸까지 내려가 확인합니다.
    const lastTile = page.locator('.tile').last()
    await scrollToTop(lastTile, -300)
    await expect.poll(() => opacity(lastTile), { timeout: 15_000 }).toBeGreaterThan(0.99)
  })
})

test.describe('카탈로그 임무 도식', () => {
  test.use({ reducedMotion: 'reduce', locale: 'ko-KR' })

  test('상세에 도식과 설명이 나오고 대화상자 안에 들어온다', async ({ page }) => {
    await page.goto('/catalog')
    await page.getByRole('button', { name: /AEHF-1 .* 상세 정보/ }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText('실제 형상 아님')).toBeVisible()
    // 도식의 선(path)이 실제로 그려졌는지(d 속성이 M으로 시작)
    await expect(dialog.locator('figure svg path')).toHaveAttribute('d', /^M/)
  })
})

test.describe('실시간 별자리', () => {
  test.use({ reducedMotion: 'reduce', locale: 'ko-KR' })

  // 홈의 밤하늘: 캔버스 그림 대신 읽을 수 있는 별자리 목록을 펼칩니다.
  test('설명을 열어 보이는 별자리 목록을 본다', async ({ page }) => {
    await page.goto('/')
    const sky = page.locator('#stop-sky')
    await sky.scrollIntoViewIfNeeded()
    await sky.getByRole('button', { name: '무엇이 보이나요?' }).click()
    await expect(sky.locator('#sky-panel')).toBeVisible()
    await expect(sky.locator('#sky-panel li').first()).toBeVisible()
  })

  test('다음 천문 현상에서 이벤트 화면으로 이동한다', async ({ page }) => {
    await page.goto('/')
    await page
      .locator('#stop-sky')
      .getByRole('link', { name: /다음 천문 현상/ })
      .click()
    await expect(page).toHaveURL(/\/event$/)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('사건의 지평선')
  })
})

test.describe('이벤트 화면', () => {
  test.use({ reducedMotion: 'reduce', locale: 'ko-KR' })

  test('일정 네 칸을 보여 주고 목차로 구역을 옮긴다', async ({ page, isMobile }) => {
    await page.goto('/event')
    await expect(page.locator('.tile')).toHaveCount(4)
    // 여기서부터는 넓은 화면에서만: 목차 링크로 구역을 옮기면 초점과 현재 위치 표시가 따라갑니다.
    test.skip(isMobile, '좁은 화면에서는 목차를 숨깁니다')
    await page.getByRole('navigation', { name: '이벤트 구역' }).getByRole('link', { name: '지평선' }).click()
    await expect(page.locator('#event-horizon')).toBeFocused()
    await expect(page.getByRole('link', { name: '지평선' })).toHaveAttribute('aria-current', 'location')
  })

  test('가로로 넘치지 않는다', async ({ page }) => {
    await page.goto('/event')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  })
})

test.describe('우주에서 지구를 보다', () => {
  test.use({ reducedMotion: 'reduce', locale: 'ko-KR' })

  test('메뉴 04로 들어오고, 이벤트는 05로 밀린다', async ({ page, isMobile }) => {
    await page.goto('/catalog')
    if (isMobile) {
      await page.getByRole('button', { name: '메뉴 열기' }).click()
      const menu = page.getByRole('dialog', { name: '주요 메뉴' })
      // 번호는 장식 글자라 링크 이름에서 빠지므로 보이는 글자로 확인합니다.
      await expect(menu.getByRole('listitem').nth(4)).toContainText(/05\s*이벤트/)
      await expect(menu.getByRole('listitem').nth(3)).toContainText(/04\s*우주에서 지구를 보다/)
      await menu.getByRole('link', { name: '우주에서 지구를 보다' }).click()
    } else {
      const nav = page.getByRole('navigation', { name: '주요 메뉴' })
      await expect(nav.getByRole('listitem').nth(3)).toContainText('04')
      await expect(nav.getByRole('listitem').nth(4)).toContainText(/05\s*이벤트/)
      await nav.getByRole('link', { name: '우주에서 지구를 보다' }).click()
    }
    // 새 화면은 지연 로딩하므로 부하가 큰 환경에서도 버티게 넉넉히 기다립니다.
    await expect(page).toHaveURL(/\/earth$/, { timeout: 15_000 })
    await expect(page.getByRole('heading', { level: 1, name: /우주에서\s*지구를\s*내려다보다/ })).toBeVisible({ timeout: 15_000 })
    // 모바일 메뉴는 닫히며 메뉴 단추로 초점을 돌려주므로, 본문 초점은 넓은 화면에서만 봅니다.
    if (!isMobile) await expect(page.locator('main')).toBeFocused()
  })

  test('홈의 시스템 목록에서 들어온다', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: /우주에서 지구를 보다.*관측 이야기/ }).click()
    await expect(page).toHaveURL(/\/earth$/)
  })

  test('목차로 장을 옮기면 그 장의 제목이 보이고 현재 위치가 바뀐다', async ({ page, isMobile }) => {
    test.skip(isMobile, '좁은 화면에서는 목차 대신 다음 단추를 씁니다')
    await page.goto('/earth')
    const rail = page.getByRole('navigation', { name: '지구 관측 구역' })
    await rail.getByRole('link', { name: '유산' }).click()
    await expect(page.locator('#earth-legacy')).toBeFocused()
    await expect(rail.getByRole('link', { name: '유산' })).toHaveAttribute('aria-current', 'location')
    await expect(page.getByRole('heading', { level: 2, name: /그리고\s*내일의\s*지도를\s*그리다/ })).toBeVisible()
    // 장이 바뀌면 첫 장의 제목(h1)은 보이지 않습니다.
    await expect(page.getByRole('heading', { level: 1 })).toBeHidden()
  })

  test('아래 띠의 다음 단추로 한 장씩 넘긴다', async ({ page, isMobile }) => {
    test.skip(!isMobile, '넓은 화면에서는 다음 단추 대신 스크롤 안내를 보여 줍니다')
    await page.goto('/earth')
    await page.getByRole('button', { name: '다음' }).click()
    await expect(page.getByRole('heading', { level: 2, name: /강과\s*구름을\s*매일\s*다시\s*읽다/ })).toBeVisible()
    await expect(page.getByRole('link', { name: '위성 카탈로그 보기' })).toBeVisible()
  })
})

test.describe('Histoire 바로가기', () => {
  test.use({ reducedMotion: 'no-preference', locale: 'ko-KR' })

  // 문서 사이트(/histoire/)는 E2E 서버에 없으므로 가짜 응답으로 바꿉니다.
  const stubDocs = async (page: import('@playwright/test').Page): Promise<void> => {
    await page.route('**/histoire/index.html', (route) => route.fulfill({ contentType: 'text/html', body: '<title>docs</title>' }))
  }

  test('누르면 전환 연출을 보여 준 뒤 문서로 이동한다', async ({ page }) => {
    await stubDocs(page)
    await page.goto('/catalog')
    await page.getByRole('link', { name: 'Histoire 컴포넌트 문서로 이동' }).click()
    // 워프 전환 연출이 보인 뒤 이동합니다.
    await expect(page.locator('.warp')).toBeVisible()
    await page.waitForURL('**/histoire/index.html')
  })

  test('동작 줄이기에서는 연출 없이 바로 이동한다', async ({ browser, baseURL }) => {
    // 이 테스트만 동작 줄이기를 켠 새 브라우저 문맥으로 엽니다.
    const context = await browser.newContext({ reducedMotion: 'reduce', locale: 'ko-KR', baseURL })
    const page = await context.newPage()
    await stubDocs(page)
    await page.goto('/catalog')
    await page.getByRole('link', { name: 'Histoire 컴포넌트 문서로 이동' }).click()
    await page.waitForURL('**/histoire/index.html')
    await context.close()
  })
})

test.describe('우주 위협', () => {
  test.use({ reducedMotion: 'reduce', locale: 'ko-KR' })

  test('관측 화면 아래로 내려가면 우주 기상과 소행성 접근을 보여 준다', async ({ page }) => {
    // 외부(NOAA) 응답은 고정한 값으로 바꿔, 지자기 폭풍 G2 상황을 만듭니다.
    await page.route('https://services.swpc.noaa.gov/products/noaa-scales.json', (route) =>
      route.fulfill({
        json: {
          '0': { DateStamp: '2026-11-16', TimeStamp: '02:19:00', R: { Scale: '0' }, S: { Scale: '0' }, G: { Scale: '2' } },
          '1': {
            DateStamp: '2026-11-16',
            TimeStamp: '02:19:00',
            R: { MinorProb: '25', MajorProb: '5' },
            S: { Prob: '5' },
            G: { Scale: '2' },
          },
        },
      }),
    )
    await page.route('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json', (route) =>
      route.fulfill({ json: [{ time_tag: '2026-11-16T00:00:00', Kp: 6.33 }] }),
    )
    await page.goto('/observatory')
    const panel = page.getByRole('region', { name: '우주 위협' })
    await panel.scrollIntoViewIfNeeded()
    // 등급 1 이상은 경고색으로 표시합니다.
    await expect(panel.locator('.hazards__value--alert', { hasText: 'G2' })).toBeVisible()
    await expect(panel.locator('.hazards__value--alert', { hasText: '6.3' })).toBeVisible()
    // 소행성 접근은 저장소의 주간 스냅샷에서 읽습니다(지난 접근은 빠질 수 있어 표 또는 '없음' 안내).
    await expect(
      panel
        .locator('table tbody tr')
        .first()
        .or(panel.getByText(/접근이 없습니다/)),
    ).toBeVisible()
  })
})

test.describe('일식·월식 망원경 시야', () => {
  test.use({ reducedMotion: 'reduce', locale: 'ko-KR' })

  // 이벤트의 일식 칸에서 관측 화면으로 넘어가면, 그 시각과 사건 종류가 주소에 실려 망원경 시야가 뜹니다.
  test('이벤트 일정의 일식에서 관측 화면의 망원경 시야로 이어진다', async ({ page }) => {
    await page.goto('/event')
    const tile = page.locator('.tile').filter({ hasText: '일식' })
    await tile.getByRole('link', { name: /그날 하늘 보기/ }).click()
    await expect(page).toHaveURL(/\/observatory\?at=.*&event=solarEclipse/)
    const panel = page.locator('.observatory__eclipse')
    await expect(panel.getByRole('img', { name: /해 앞을 지나는 달/ })).toBeVisible()
    await expect(panel.locator('.eclipse__badge')).toContainText('이 관측지에서')
  })

  // 시각 막대(slider)는 키보드 화살표로 움직이고, 값은 "절정 0:05 후"처럼 읽을 수 있는 글로 알립니다.
  test('시각 막대를 움직이면 절정 기준 시각이 바뀐다', async ({ page }) => {
    await page.goto('/observatory?at=2028-12-31T16:52:00.000Z&event=lunarEclipse')
    const slider = page.locator('.observatory__eclipse').getByRole('slider')
    await expect(slider).toHaveAttribute('aria-valuetext', '절정')
    await slider.focus()
    await page.keyboard.press('ArrowRight')
    await expect(slider).toHaveAttribute('aria-valuetext', /절정 0:\d\d 후/)
  })
})

test.describe('커밋 은하수', () => {
  test.use({ reducedMotion: 'reduce', locale: 'ko-KR' })

  test('홈의 시스템 목록에서 들어와 행성계를 고르면 상세를 보여 주고, 전체 보기로 돌아간다', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: /커밋 은하수.*3D 행성계/ }).click()
    await expect(page).toHaveURL(/\/galaxy$/, { timeout: 15_000 })
    await expect(page.getByRole('heading', { level: 1, name: '커밋 은하수' })).toBeVisible()
    // 그림은 role="img"와 글 요약을 갖습니다(3D를 못 보는 환경의 대안은 목록).
    await expect(page.getByRole('img', { name: /커밋 은하수 3D 그림/ })).toBeVisible()
    const list = page.getByRole('region', { name: '행성계 목록' })
    const item = list.getByRole('button', { name: /beyond-the-quasar/ })
    await item.click()
    await expect(item).toHaveAttribute('aria-pressed', 'true')
    const detail = page.getByRole('region', { name: 'beyond-the-quasar' })
    await expect(detail).toContainText('최근 커밋')
    await expect(detail.locator('ol li').first()).toBeVisible()
    // 그림 위의 '전체 보기'를 누르면 선택이 풀립니다.
    await page.getByRole('button', { name: '전체 보기' }).click()
    await expect(item).toHaveAttribute('aria-pressed', 'false')
  })

  test('머리글 메뉴 06으로 들어온다', async ({ page, isMobile }) => {
    await page.goto('/catalog')
    if (isMobile) {
      await page.getByRole('button', { name: '메뉴 열기' }).click()
      const menu = page.getByRole('dialog', { name: '주요 메뉴' })
      await expect(menu.getByRole('listitem').nth(5)).toContainText(/06\s*커밋 은하수/)
      await menu.getByRole('link', { name: '커밋 은하수' }).click()
    } else {
      const nav = page.getByRole('navigation', { name: '주요 메뉴' })
      await expect(nav.getByRole('listitem').nth(5)).toContainText(/06\s*커밋 은하수/)
      await nav.getByRole('link', { name: '커밋 은하수' }).click()
    }
    await expect(page).toHaveURL(/\/galaxy$/, { timeout: 15_000 })
    await expect(page.getByRole('heading', { level: 1, name: '커밋 은하수' })).toBeVisible({ timeout: 15_000 })
  })

  test('검색 팔레트에서 화면 이름으로 찾아 들어온다', async ({ page }) => {
    await page.goto('/catalog')
    await page.keyboard.press('Control+k')
    const input = page.getByRole('combobox', { name: '위성과 화면 검색' })
    await input.fill('은하수')
    await expect(page.getByRole('option', { name: /커밋 은하수/ })).toHaveAttribute('aria-selected', 'true')
    await input.press('Enter')
    await expect(page).toHaveURL(/\/galaxy$/)
  })
})

test.describe('배포 직후', () => {
  test('열어 둔 탭에서 사라진 화면 조각을 받지 못하면 가려던 주소로 한 번 새로고침한다', async ({ page }) => {
    // 첫 화면에서 받은 JS(첫 화면 공통 조각)는 새 배포에도 있다고 보고, 그 뒤에 처음 받는 조각만 사라진 것으로 만듭니다.
    const loaded = new Set<string>()
    page.on('requestfinished', (request) => {
      if (request.url().endsWith('.js')) loaded.add(request.url())
    })
    await page.goto('/observatory')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
    // 아직 받지 않은 JS 조각 요청은 실패시킵니다(새 배포로 이전 파일이 사라진 상황).
    await page.route(/\/assets\/.+\.js$/, (route) => (loaded.has(route.request().url()) ? route.continue() : route.abort()))

    // 콘솔 경고를 모읍니다(더 새로 고침하지 않는다는 안내를 확인하려고).
    const warnings: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'warning') warnings.push(message.text())
    })
    const reloaded = page.waitForEvent('load')
    // 메뉴 링크와 같은 앱 안 이동(모바일은 메뉴가 접혀 있어 주소 이동으로 대신함)
    await page.evaluate(() => {
      history.pushState({}, '', '/catalog')
      dispatchEvent(new PopStateEvent('popstate'))
    })
    await reloaded
    await expect(page).toHaveURL(/\/catalog$/)
    // 새로 고침 뒤 앱은 다시 뜨고, 카탈로그 조각을 또 받지 못하면 복구 처리까지 가지만 더 새로 고침하지 않습니다(무한 새로 고침 방지).
    await expect.poll(() => warnings.some((text) => text.includes('[chunk-reload]')), { timeout: 5000 }).toBe(true)
    const again = await page.waitForEvent('load', { timeout: 3000 }).then(
      () => true,
      () => false,
    )
    expect(again).toBe(false)
  })
})
