import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page, type Route } from '@playwright/test'

// 포트폴리오 화면은 외부 서비스가 끊겨도 내용과 함께 떠야 합니다.
// localhost 밖으로 나가는 요청을 모두 끊고(오프라인·차단과 같은 상황), .env 없이 만든 빌드로 모든 화면을 돌아봅니다.
const isLocal = (url: URL) => url.hostname === 'localhost' || url.hostname === '127.0.0.1'
// 색 대비는 프로젝트 방침(디자인 우선)으로 accessibility.spec.ts와 같이 뺍니다.
const axe = (page: Page) => new AxeBuilder({ page }).disableRules(['color-contrast'])
const violations = async (page: Page) => (await axe(page).analyze()).violations.map((item) => `${item.id}: ${item.nodes[0]?.target}`)

test.use({ reducedMotion: 'reduce', locale: 'ko-KR' })

let blocked: string[]
let pageErrors: string[]

test.beforeEach(async ({ context, page }) => {
  blocked = []
  pageErrors = []
  await context.route(
    (url) => !isLocal(url),
    (route) => {
      blocked.push(route.request().url())
      return route.abort('internetdisconnected')
    },
  )
  page.on('pageerror', (error) => pageErrors.push(error.message))
})

test.afterEach(() => {
  expect(pageErrors, '처리하지 못한 오류').toEqual([])
})

// 실행 중 외부 요청은 우주 기상(NOAA SWPC)뿐입니다. 궤도(CelesTrak)·소행성(NASA/JPL)은 저장소 스냅샷만 씁니다.
const LIVE_HOSTS = new Set(['services.swpc.noaa.gov'])
const externalHosts = () => [...new Set(blocked.map((url) => new URL(url).hostname))].filter((host) => !LIVE_HOSTS.has(host))

const SCREENS = [
  { path: '/', heading: /Beyond the Quasar|쿼사르/ },
  { path: '/control?sat=25544', heading: /위성 관제/ },
  { path: '/catalog', heading: /위성 카탈로그/ },
  { path: '/observatory', heading: /천체 관측/ },
  { path: '/earth', heading: /우주에서 지구를 보다/ },
  { path: '/event', heading: /사건의 지평선/ },
]

for (const { path, heading } of SCREENS) {
  test(`오프라인 ${path}: 내용과 함께 뜨고 axe 위반이 없다`, async ({ page }) => {
    await page.goto(path)
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page).toHaveTitle(heading)
    await page.waitForLoadState('networkidle')
    // 오류 안내 없이 본문이 채워져 있어야 합니다.
    await expect(page.locator('main [role="alert"]')).toHaveCount(0)
    expect((await page.locator('main').innerText()).trim().length).toBeGreaterThan(100)
    expect(await violations(page)).toEqual([])
    expect(externalHosts(), 'NOAA 말고 밖으로 나간 요청').toEqual([])
  })
}

test('오프라인 없는 주소: 404 화면이 홈 링크와 함께 뜬다', async ({ page }) => {
  await page.goto('/no-such-orbit')
  await expect(page).toHaveTitle(/페이지를 찾을 수 없음/)
  await expect(page.getByRole('heading', { level: 1, name: '궤도를 벗어난 페이지입니다' })).toBeVisible()
  await page.getByRole('link', { name: '홈으로 돌아가기' }).click()
  await expect(page).toHaveTitle(/Beyond the Quasar/)
  await expect(page.locator('main')).toContainText(/\S{20,}/)
  expect(await violations(page)).toEqual([])
})

test('오프라인 우주에서 지구를 보다: 첫 장 제목·본문·이동 단추가 보인다', async ({ page }) => {
  await page.goto('/earth')
  await expect(page.getByRole('heading', { level: 1, name: /우주에서\s*지구를\s*내려다보다/ })).toBeVisible()
  await expect(page.getByText(/국제우주정거장/)).toBeVisible()
  await expect(page.getByRole('link', { name: '위성 관제 보기' })).toBeVisible()
})

test('오프라인 관제: 궤도 스냅샷으로 위성을 추적하고 통과 예측을 계산한다', async ({ page }) => {
  await page.goto('/control?sat=25544')
  await expect(page.getByRole('region', { name: '원격 측정' })).toContainText('ISS')
  const roster = page.getByRole('region', { name: '위성 목록' })
  await roster.getByRole('button', { name: /^군사/ }).click()
  await expect(roster.locator('.roster__item').first()).toBeVisible()
  await page.getByRole('tab', { name: '통과 예측' }).click()
  // ISS는 서울 상공을 하루에도 여러 번 지나므로 시작·종료 시각이 있는 표가 보입니다.
  await expect(page.getByRole('table').filter({ hasText: '24시간 이내 통과' }).locator('tbody tr').first()).toBeVisible()
})

test('오프라인 카탈로그: 필터·검색·보기 전환과 위성 상세가 스냅샷으로 동작한다', async ({ page }) => {
  await page.goto('/catalog')
  const count = page.getByRole('status').filter({ hasText: /기 표시/ })
  await expect(count).toHaveText(/1\d\d기 표시/)
  const filters = page.getByRole('complementary', { name: '필터' })
  await filters.getByRole('button', { name: /^유인 우주정거장/ }).click()
  await expect(count).toHaveText(/^[1-9]기 표시/)
  await page.getByRole('button', { name: /ISS \(ZARYA\) 상세 정보/ }).click()
  const dialog = page.getByRole('dialog', { name: '위성 정보' })
  await expect(dialog.getByRole('heading', { name: /ISS/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await page.getByLabel('위성 검색').fill('존재하지않는위성')
  await expect(page.getByText('조건에 맞는 위성이 없습니다')).toBeVisible()
  await page.getByRole('button', { name: '필터 초기화' }).click()
  await expect(count).toHaveText(/1\d\d기 표시/)
  const views = page.getByRole('group', { name: '보기 방식' })
  await views.getByRole('button', { name: '궤도 분포' }).click()
  await expect(views.getByRole('button', { name: '궤도 분포' })).toHaveAttribute('aria-pressed', 'true')
})

test('오프라인 카탈로그: 주소의 위성 번호로 상세가 바로 열린다', async ({ page }) => {
  await page.goto('/catalog?sat=25544')
  await expect(page.getByRole('dialog').getByRole('heading', { name: /ISS/ })).toBeVisible()
})

test('오프라인 관측: 대상을 고르면 고도 곡선이 다시 그려진다', async ({ page }) => {
  await page.goto('/observatory')
  await page.getByRole('button', { name: /M45 Pleiades/ }).click()
  await expect(page.getByRole('heading', { name: /고도 곡선 · M45/ })).toBeVisible()
  await expect(page.locator('.brief__time').first()).toHaveText(/\d/)
})

test('오프라인 이벤트: 일정 네 칸이 계산되어 보인다', async ({ page }) => {
  await page.goto('/event')
  await expect(page.locator('.tile')).toHaveCount(4)
  for (const tile of await page.locator('.tile').all()) await expect(tile).toContainText(/\d{4}/)
})

test('오프라인 관측: 우주 기상은 NOAA 대신 스냅샷으로 보이고 그렇다고 알린다', async ({ page }) => {
  await page.goto('/observatory')
  const hazards = page.locator('.observatory__hazards')
  await hazards.scrollIntoViewIfNeeded()
  await expect(hazards.getByRole('status').filter({ hasText: '오프라인 데이터로 표시 중' })).toBeVisible()
  await expect(hazards.locator('.hazards__value').first()).toBeVisible()
  await expect(hazards.getByRole('alert')).toHaveCount(0)
  // 소행성 접근은 저장소 스냅샷이라 표나 '접근 없음' 안내가 보입니다.
  await expect(hazards.locator('.hazards__neo table, .hazards__neo .hazards__state')).not.toHaveCount(0)
  expect(
    blocked.some((url) => url.includes('services.swpc.noaa.gov')),
    'NOAA 요청을 실제로 막았는지',
  ).toBe(true)
  expect(await violations(page)).toEqual([])
})

test('오프라인 관측: 스냅샷의 소행성 접근이 모두 지난 뒤에 열어도 표가 비지 않는다', async ({ page }) => {
  // 주간 갱신이 오래 멈춘 저장소를 몇 달 뒤에 받아 띄운 상황
  await page.clock.setFixedTime(new Date('2027-06-01T12:00:00Z'))
  await page.goto('/observatory')
  const neo = page.locator('.hazards__neo')
  await neo.scrollIntoViewIfNeeded()
  await expect(neo.locator('tbody tr').first()).toBeVisible()
  await expect(neo).toContainText('지난 접근')
  await expect(page.locator('.observatory__hazards .hazards__value').first()).toBeVisible()
})

// 배포본에서 NOAA만 끊기거나 이상하게 답하는 경우(localhost 요청은 그대로 둠)
test.describe('NOAA 장애', () => {
  const FAILURES = [
    { name: '503을 돌려줌', handle: (route: Route) => route.fulfill({ status: 503, body: 'Service Unavailable' }) },
    {
      name: 'JSON이 아닌 본문',
      handle: (route: Route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<html>maintenance</html>' }),
    },
    {
      name: '형식이 바뀐 JSON',
      handle: (route: Route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"0":{"G":{}}}' }),
    },
  ]

  for (const { name, handle } of FAILURES) {
    test(`${name}: 우주 기상을 스냅샷으로 보여 준다`, async ({ page }) => {
      await page.unrouteAll({ behavior: 'ignoreErrors' })
      await page.context().unrouteAll({ behavior: 'ignoreErrors' })
      await page.context().route(
        (url) => !isLocal(url),
        (route) =>
          new URL(route.request().url()).hostname === 'services.swpc.noaa.gov' ? handle(route) : route.abort('internetdisconnected'),
      )
      await page.goto('/observatory')
      const hazards = page.locator('.observatory__hazards')
      await hazards.scrollIntoViewIfNeeded()
      await expect(hazards.getByRole('status').filter({ hasText: '오프라인 데이터로 표시 중' })).toBeVisible()
      await expect(hazards.locator('.hazards__value').first()).toBeVisible()
      await expect(hazards.getByRole('alert')).toHaveCount(0)
    })
  }

  test('답이 없음: 시간 제한(8초) 뒤 스냅샷으로 넘어간다', async ({ page, isMobile }) => {
    test.skip(isMobile, '시간 제한 동작은 화면 크기와 관계없으므로 한 번만 봅니다')
    await page.context().unrouteAll({ behavior: 'ignoreErrors' })
    // 응답하지 않는 요청(차단된 방화벽처럼 끝없이 기다림)
    await page.context().route(
      (url) => !isLocal(url),
      (route) =>
        new URL(route.request().url()).hostname === 'services.swpc.noaa.gov'
          ? new Promise<void>(() => {})
          : route.abort('internetdisconnected'),
    )
    await page.goto('/observatory')
    const hazards = page.locator('.observatory__hazards')
    await hazards.scrollIntoViewIfNeeded()
    await expect(hazards.getByRole('status').filter({ hasText: '오프라인 데이터로 표시 중' })).toBeVisible({ timeout: 20_000 })
    await expect(hazards.locator('.hazards__value').first()).toBeVisible()
  })
})
