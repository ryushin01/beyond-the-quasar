// 오프라인 E2E 검사입니다. 포트폴리오 화면은 외부 서비스가 끊겨도 내용과 함께 떠야 합니다.
// localhost 밖으로 나가는 요청을 모두 끊고(오프라인·차단과 같은 상황), .env 없이 만든 빌드로 모든 화면을 돌아봅니다.

import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page, type Route } from '@playwright/test'

// 이 컴퓨터로 가는 요청인지
const isLocal = (url: URL) => url.hostname === 'localhost' || url.hostname === '127.0.0.1'
// 색 대비는 프로젝트 방침(디자인 우선)으로 accessibility.spec.ts와 같이 뺍니다.
const axe = (page: Page) => new AxeBuilder({ page }).disableRules(['color-contrast'])
// axe 위반을 "규칙 이름: 걸린 요소" 목록으로
const violations = async (page: Page) => (await axe(page).analyze()).violations.map((item) => `${item.id}: ${item.nodes[0]?.target}`)

test.use({ reducedMotion: 'reduce', locale: 'ko-KR' })

// 막은 요청 주소와, 페이지에서 난 처리되지 않은 오류를 테스트마다 모읍니다.
let blocked: string[]
let pageErrors: string[]

// 모든 테스트 앞에서: 밖으로 나가는 요청을 "인터넷 끊김"으로 실패시키고, 페이지 오류를 듣습니다.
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

// 모든 테스트 뒤에서: 처리되지 않은 오류가 하나도 없어야 합니다.
test.afterEach(() => {
  expect(pageErrors, '처리하지 못한 오류').toEqual([])
})

// 실행 중 외부 요청은 우주 기상(NOAA SWPC)뿐입니다. 궤도(CelesTrak)·소행성(NASA/JPL)은 저장소 스냅샷만 씁니다.
const LIVE_HOSTS = new Set(['services.swpc.noaa.gov'])
// NOAA 말고 밖으로 나가려던 요청의 호스트 목록(비어 있어야 함)
const externalHosts = () => [...new Set(blocked.map((url) => new URL(url).hostname))].filter((host) => !LIVE_HOSTS.has(host))

// 돌아볼 화면과 기대하는 문서 제목
const SCREENS = [
  { path: '/', heading: /Beyond the Quasar|쿼사르/ },
  { path: '/control?sat=25544', heading: /위성 관제/ },
  { path: '/catalog', heading: /위성 카탈로그/ },
  { path: '/observatory', heading: /천체 관측/ },
  { path: '/earth', heading: /우주에서 지구를 보다/ },
  { path: '/event', heading: /사건의 지평선/ },
  { path: '/galaxy', heading: /커밋 은하수/ },
]

for (const { path, heading } of SCREENS) {
  test(`오프라인 ${path}: 내용과 함께 뜨고 axe 위반이 없다`, async ({ page }) => {
    // 홈은 셰이더 화면이라 부하가 높을 때 오래 걸립니다(제한 시간 세 배).
    test.slow(path === '/', '홈은 셰이더 화면이라 부하가 높을 때 오래 걸립니다')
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

// 없는 주소도 오프라인에서 404 화면이 뜨고 홈으로 돌아갈 수 있어야 합니다.
test('오프라인 없는 주소: 404 화면이 홈 링크와 함께 뜬다', async ({ page }) => {
  await page.goto('/no-such-orbit')
  await expect(page).toHaveTitle(/페이지를 찾을 수 없음/)
  await expect(page.getByRole('heading', { level: 1, name: '궤도를 벗어난 페이지입니다' })).toBeVisible()
  await page.getByRole('link', { name: '홈으로 돌아가기' }).click()
  await expect(page).toHaveTitle(/Beyond the Quasar/)
  await expect(page.locator('main')).toContainText(/\S{20,}/)
  expect(await violations(page)).toEqual([])
})

// 지구 화면: WebGL 없이도 보이는 글과 단추
test('오프라인 우주에서 지구를 보다: 첫 장 제목·본문·이동 단추가 보인다', async ({ page }) => {
  await page.goto('/earth')
  await expect(page.getByRole('heading', { level: 1, name: /우주에서\s*지구를\s*내려다보다/ })).toBeVisible()
  await expect(page.getByText(/국제우주정거장/)).toBeVisible()
  await expect(page.getByRole('link', { name: '위성 관제 보기' })).toBeVisible()
})

// 관제: 스냅샷만으로 위성 위치와 통과 예측을 계산합니다(SGP4는 브라우저 안에서 돎).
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

// 카탈로그: 필터 → 상세 대화상자 → Escape로 닫기 → 결과 없는 검색 → 초기화 → 보기 전환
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

// 공유 받은 주소(?sat=번호)로 열어도 상세가 바로 뜹니다.
test('오프라인 카탈로그: 주소의 위성 번호로 상세가 바로 열린다', async ({ page }) => {
  await page.goto('/catalog?sat=25544')
  await expect(page.getByRole('dialog').getByRole('heading', { name: /ISS/ })).toBeVisible()
})

// 관측: 천체 위치 계산(Astronomy Engine)도 브라우저 안에서 돕니다.
test('오프라인 관측: 대상을 고르면 고도 곡선이 다시 그려진다', async ({ page }) => {
  await page.goto('/observatory')
  await page.getByRole('button', { name: /M45 Pleiades/ }).click()
  await expect(page.getByRole('heading', { name: /고도 곡선 · M45/ })).toBeVisible()
  await expect(page.locator('.brief__time').first()).toHaveText(/\d/)
})

// 이벤트: 다음 일식·월식 등 일정 네 칸이 연도와 함께 보입니다.
test('오프라인 이벤트: 일정 네 칸이 계산되어 보인다', async ({ page }) => {
  await page.goto('/event')
  await expect(page.locator('.tile')).toHaveCount(4)
  for (const tile of await page.locator('.tile').all()) await expect(tile).toContainText(/\d{4}/)
})

// 우주 기상: NOAA에 닿지 못하면 스냅샷으로 대신 보여 주고, 그 사실을 알립니다(오류 안내가 아니라 상태 안내로).
// 커밋 은하수: GitHub를 부르지 않고 저장소의 스냅샷만으로 목록과 상세가 채워집니다.
test('오프라인 커밋 은하수: 스냅샷으로 행성계 목록과 상세가 보인다', async ({ page }) => {
  await page.goto('/galaxy')
  const list = page.getByRole('region', { name: '행성계 목록' })
  await expect(list.getByRole('button').first()).toBeVisible()
  await list.getByRole('button', { name: /beyond-the-quasar/ }).click()
  const detail = page.getByRole('region', { name: 'beyond-the-quasar' })
  await expect(detail).toContainText('병합된 가지')
  await expect(detail.getByRole('link', { name: /GitHub에서 저장소 보기/ })).toHaveAttribute(
    'href',
    'https://github.com/ryushin01/beyond-the-quasar',
  )
  expect(externalHosts(), 'NOAA 말고 밖으로 나간 요청').toEqual([])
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

// 주간 갱신이 오래 멈춘 저장소를 몇 달 뒤에 받아 띄운 상황: 시계를 미래로 고정해 스냅샷의 접근이 모두 지난 때를 만듭니다.
test('오프라인 관측: 스냅샷의 소행성 접근이 모두 지난 뒤에 열어도 표가 비지 않는다', async ({ page }) => {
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
  // NOAA가 실패하는 세 가지 방식: 서버 오류, JSON이 아닌 본문, 형식이 바뀐 JSON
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
      // beforeEach가 건 "모두 끊기" 규칙을 풀고, NOAA만 정해 둔 방식으로 답하게 다시 겁니다.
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

  // NOAA가 아무 답도 하지 않는 경우: 끝나지 않는 약속을 돌려줘 요청을 붙잡아 둡니다(차단된 방화벽처럼).
  // 앱의 시간 제한(8초)이 끊고 스냅샷으로 넘어가야 합니다.
  test('답이 없음: 시간 제한(8초) 뒤 스냅샷으로 넘어간다', async ({ page, isMobile }) => {
    test.skip(isMobile, '시간 제한 동작은 화면 크기와 관계없으므로 한 번만 봅니다')
    await page.context().unrouteAll({ behavior: 'ignoreErrors' })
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
