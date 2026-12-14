// README 화면(docs/images/*.jpg)과 링크 공유 미리보기(public/og.jpg)를 다시 찍는 스크립트입니다.
// 먼저 사이트를 빌드해 띄워 두세요: bun run build:site && bun run preview
// 사용: BASE_URL=http://localhost:4173 bun run screenshots
// 일부만: ONLY=event-horizon,mobile-event bun run screenshots (이름은 docs/images의 파일 이름, 공유 미리보기는 og)

// Playwright의 크롬 브라우저를 코드로 조종합니다.
import { chromium } from '@playwright/test'

// 찍을 사이트 주소, 저장 폴더, 일부만 찍을 때의 이름 집합
const BASE = process.env.BASE_URL ?? 'http://localhost:4173'
const OUT = 'docs/images'
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null
// 이 이름을 찍어야 하는지(ONLY가 없으면 모두)
const wanted = (name) => !ONLY || ONLY.has(name)
// WebGL(블랙홀·궤도 지구본)이 그려지도록 소프트웨어 렌더러를 켭니다.
// 「우주에서 지구를 보다」는 소프트웨어 렌더러에서 정적 대체 화면을 쓰므로, 그 화면은 GPU로 찍습니다(맥: GL=metal).
const GL = process.env.GL ? [`--use-angle=${process.env.GL}`] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const browser = await chromium.launch({ args: [...GL, '--ignore-gpu-blocklist'] })

// 화면 크기: 데스크톱 1440×900, 모바일 393×800(2배 밀도, 터치)
const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }
const MOBILE = { viewport: { width: 393, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }

// 화면 하나를 엽니다. 한국어·어두운 테마로 맞추고, 관측 지점(site)이 있으면 저장소에 미리 넣습니다.
async function open(path, device = DESKTOP, site) {
  const context = await browser.newContext({ ...device, locale: 'ko-KR', colorScheme: 'dark' })
  const page = await context.newPage()
  // 페이지의 스크립트가 돌기 전에 실행됩니다. 앱이 localStorage에서 언어와 관측 지점을 읽기 때문입니다.
  await page.addInitScript((id) => {
    localStorage.setItem('btq:locale', JSON.stringify('ko'))
    if (id) localStorage.setItem('btq:site', JSON.stringify(id))
  }, site)
  // 통신이 잠잠해질 때까지 기다린 뒤, 첫 방문 로딩 화면(격자 칸이 걷히는 연출)이 DOM에서 사라질 때까지 기다립니다.
  // 기기가 바쁘면 이 연출이 고정 대기(2.5초)보다 길어져 검은 화면이 찍혔습니다. 그 뒤 등장 연출이 끝나도록 2.5초 더 기다립니다.
  await page.goto(BASE + path, { waitUntil: 'networkidle' })
  await page.locator('.loader').waitFor({ state: 'detached', timeout: 60_000 })
  await page.waitForTimeout(2500)
  return { page, context }
}

// 화면(또는 요소)을 JPEG로 저장합니다.
const shot = async (target, name) => {
  if (!wanted(name)) return
  await target.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 82 })
  console.log('저장', name)
}

// 홈의 구역(#stop-*) 진행도(0~1)에 맞춰 스크롤합니다. 홈은 스크롤에 따라 장면이 바뀌기 때문입니다.
async function stop(page, id, ratio) {
  await page.evaluate(
    ([sid, r]) => {
      const el = document.getElementById(sid)
      const top = el.getBoundingClientRect().top + window.scrollY
      window.scrollTo({ top: top + Math.max(0, el.offsetHeight - window.innerHeight) * r, behavior: 'instant' })
    },
    [id, ratio],
  )
  await page.waitForTimeout(2200)
}

// 카탈로그의 탐색 구역 제목을 머리글 바로 아래에 둡니다.
async function toStep(page) {
  await page.evaluate(() => {
    const step = document.querySelector('.catalog__step')
    window.scrollTo({ top: step.getBoundingClientRect().top + window.scrollY - 90, behavior: 'instant' })
  })
  await page.waitForTimeout(2500)
}

// 이벤트·지구 화면의 장(#event-*, #earth-*)을 화면 맨 위에 둡니다.
async function chapter(page, id) {
  await page.evaluate((cid) => {
    const el = document.getElementById(cid)
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: 'instant' })
  }, id)
  await page.waitForTimeout(4000)
}

// 링크 공유 미리보기(public/og.jpg): 홈 첫 화면을 README와 같은 1440×900 배치 그대로 1200×750으로 줄여 찍습니다.
// README 화면과 함께 다시 찍어, 로고나 첫 화면이 바뀌어도 미리보기에 옛 모습이 남지 않게 합니다.
if (wanted('og')) {
  const { page, context } = await open('/', { ...DESKTOP, deviceScaleFactor: 1200 / 1440 })
  await page.screenshot({ path: 'public/og.jpg', type: 'jpeg', quality: 82 })
  console.log('저장', 'og')
  await context.close()
}

{
  // 홈: 첫 화면, 밤하늘, 위성 플레이트, 궤도 축
  const { page, context } = await open('/')
  await shot(page, 'home-hero')
  await stop(page, 'stop-sky', 0)
  await shot(page, 'home-sky')
  await stop(page, 'stop-assets', 0.55)
  await shot(page, 'home-plates')
  await stop(page, 'stop-axes', 0.5)
  await shot(page, 'home-axes')
  // Histoire 바로가기: 워프 전환 중간
  await stop(page, 'stop-board', 1)
  await page.getByRole('link', { name: /Histoire/ }).click()
  await page.waitForTimeout(900)
  await shot(page, 'histoire-warp')
  await context.close()
}

{
  // 이벤트: 입구와 사건의 지평선
  const { page, context } = await open('/event')
  await shot(page, 'event-entrance')
  await chapter(page, 'event-horizon')
  await shot(page, 'event-horizon')
  await context.close()
}

{
  // 우주에서 지구를 보다: 궤도(수면 위의 지구)와 유산(도시 불빛) 장
  const { page, context } = await open('/earth')
  await page.waitForTimeout(2000)
  await shot(page, 'earth-orbit')
  await chapter(page, 'earth-legacy')
  await shot(page, 'earth-legacy')
  await context.close()
}

{
  // 관측소: 하늘 지도
  const { page, context } = await open('/observatory')
  // 하늘 지도와 대상 목록이 화면을 채우게 스크롤합니다.
  await page.evaluate(() => {
    const sky = document.querySelector('.observatory__sky')
    window.scrollTo({ top: sky.getBoundingClientRect().top + window.scrollY - 16, behavior: 'instant' })
  })
  await page.waitForTimeout(2000)
  await shot(page, 'observatory')
  await context.close()
}
// 관측소: 화각 시뮬레이터(오리온 대성운을 골라 기본 장비로 본 모습)
{
  const { page, context } = await open('/observatory')
  await page.getByRole('button', { name: /M42 Orion/ }).click()
  const panel = page.locator('.observatory__fov')
  await panel.scrollIntoViewIfNeeded()
  // 조준 커서(마우스를 따라다니는 표시)가 글자를 가리지 않게 마우스를 구석으로 옮깁니다.
  await page.mouse.move(2, 2)
  await page.waitForTimeout(1500)
  await shot(panel, 'fov')
  await context.close()
}
{
  // 관측소: 우주 위협 패널(NOAA 실시간 + JPL 주간 스냅샷)
  const { page, context } = await open('/observatory')
  const panel = page.locator('.observatory__hazards')
  await panel.scrollIntoViewIfNeeded()
  await page.waitForTimeout(4000)
  await shot(panel, 'hazards')
  await context.close()
}
// 관측소: 일식·월식의 망원경 시야. 주소로 그 사건의 시각을 넘기고, 보이는 관측 지점을 고릅니다.
for (const [name, query, site] of [
  ['eclipse-solar', 'event=solarEclipse&at=2027-02-06T16:00:00Z', 'atacama'],
  ['eclipse-lunar', 'event=lunarEclipse&at=2028-12-31T16:00:00Z', 'daejeon'],
]) {
  const { page, context } = await open(`/observatory?${query}`, DESKTOP, site)
  await shot(page.locator('.observatory__eclipse'), name)
  await context.close()
}

{
  // 관제: 군사 필터 + 추적 중인 위성, 지구본
  const { page, context } = await open('/control')
  const roster = page.getByRole('region', { name: '위성 목록' })
  await roster.getByRole('button', { name: /^군사/ }).click()
  await roster.locator('.roster__item').first().click()
  await page.waitForTimeout(2000)
  await shot(page, 'control-map')
  await page.getByRole('button', { name: '지구본' }).click()
  await page.waitForTimeout(3000)
  await shot(page, 'control-globe')
  // 검색 팔레트
  await page.getByRole('button', { name: /^검색/ }).click()
  await page.keyboard.type('GPS')
  await page.waitForTimeout(1200)
  await shot(page, 'palette')
  await context.close()
}

{
  // 관제: 통과 예측(맨눈 표시와 달력 내보내기). 대전의 저녁(18시)으로 시계를 맞춰 국제우주정거장의 맨눈 통과가 나오게 합니다.
  const context = await browser.newContext({ ...DESKTOP, viewport: { width: 1440, height: 1300 }, locale: 'ko-KR', colorScheme: 'dark' })
  const page = await context.newPage()
  await page.addInitScript(() => {
    localStorage.setItem('btq:locale', JSON.stringify('ko'))
    // 시계를 고정하면 첫 방문 프리로더가 끝나지 않으므로 건너뜁니다.
    sessionStorage.setItem('btq:intro-seen', '1')
  })
  // UTC 9시 = 한국 18시
  const evening = new Date()
  evening.setUTCHours(9, 0, 0, 0)
  // 맨눈 통과는 날마다 있지 않습니다. 오늘부터 하루씩 뒤로 가며, 맨눈 표시가 나오는 저녁을 찾습니다(최대 3주).
  if (wanted('control-passes')) {
    for (let day = 0; day < 21; day++) {
      await page.clock.setFixedTime(new Date(evening.getTime() + day * 86_400_000))
      await page.goto(`${BASE}/control?sat=25544`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(3000)
      if ((await page.locator('.panels__visible').count()) > 0) break
    }
    // 탭부터 내보내기 링크까지만 담습니다(아래 빈 칸 제외).
    const top = await page.locator('.panels').boundingBox()
    const bottom = await page.locator('.panels__actions').boundingBox()
    await page.screenshot({
      path: `${OUT}/control-passes.jpg`,
      type: 'jpeg',
      quality: 82,
      clip: { x: top.x, y: top.y, width: top.width, height: bottom.y + bottom.height + 8 - top.y },
    })
    console.log('저장', 'control-passes')
  }
  await context.close()
}

{
  // 카탈로그: 군사 위성 플레이트, 상세, 궤도 분포도, 3D 궤도
  const { page, context } = await open('/catalog?category=military')
  await shot(page, 'catalog-hero')
  // 첫 화면 아래 탐색 구역(타일 목록과 조건 선택 패널)이 화면을 채우게
  await toStep(page)
  await shot(page, 'catalog')
  await page.getByRole('button', { name: 'SBIRS GEO-1 (USA 230) 상세 정보' }).click()
  await page.waitForTimeout(1500)
  await shot(page, 'catalog-detail')
  await context.close()
}
{
  const { page, context } = await open('/catalog?category=military&view=orbit')
  await toStep(page)
  // 군사 위성 점 하나에 포인터를 올려 말풍선을 띄웁니다.
  const box = await page.locator('.scatter__point--mil').nth(8).boundingBox()
  if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForTimeout(1000)
  await shot(page, 'orbit-map')
  await context.close()
}
{
  // 3D 궤도
  const { page, context } = await open('/catalog?category=military&view=globe')
  // 첫 화면 아래 탐색 구역(3D 궤도)이 화면을 채우게 내린 뒤, 장면이 그려질 때까지 기다립니다.
  await toStep(page)
  await page.waitForTimeout(3000)
  await shot(page, 'orbit-globe')
  await context.close()
}

// 커밋 은하수: 은하 전체와, 이 저장소의 행성계로 다가간 모습(WebGL이라 GPU로 찍는 편이 좋습니다: GL=metal)
{
  const { page, context } = await open('/galaxy')
  // 은하 지도와 목록이 화면을 채우게 내립니다(머리글 높이만큼 남김).
  await page.evaluate(() => {
    const body = document.querySelector('.galaxy-page__body')
    window.scrollTo({ top: body.getBoundingClientRect().top + window.scrollY - 96, behavior: 'instant' })
  })
  await page.waitForTimeout(2500)
  await page.mouse.move(2, 2)
  await shot(page, 'galaxy')
  await page.getByRole('button', { name: /beyond-the-quasar/ }).click()
  await page.mouse.move(2, 2)
  await page.waitForTimeout(3500)
  await shot(page, 'galaxy-system')
  await context.close()
}

{
  // 모바일: 홈, 관제, 지구, 이벤트
  const { page, context } = await open('/', MOBILE)
  await shot(page, 'mobile-home')
  await stop(page, 'stop-sky', 0)
  await shot(page, 'mobile-sky')
  await context.close()
}
{
  const { page, context } = await open('/control', MOBILE)
  // 지상 궤적 지도가 화면 위쪽에 오게 스크롤합니다.
  await page
    .getByText('지상 궤적 지도')
    .first()
    .evaluate((el) => {
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: 'instant' })
    })
  await page.waitForTimeout(1500)
  await shot(page, 'mobile-control')
  await context.close()
}
{
  const { page, context } = await open('/earth', MOBILE)
  await page.waitForTimeout(2000)
  await shot(page, 'mobile-earth')
  await context.close()
}
{
  const { page, context } = await open('/event', MOBILE)
  await chapter(page, 'event-horizon')
  await shot(page, 'mobile-event')
  await context.close()
}

// 브라우저를 닫습니다.
await browser.close()
