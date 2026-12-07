// 시각 회귀(toHaveScreenshot) 설정입니다. 화면을 찍어 저장해 둔 기준 이미지와 비교합니다.
// 글자 그리는 방식이 운영체제마다 달라, 기준 이미지는 Linux(Playwright 공식 Docker 이미지)에서만 만들고 비교합니다.
// 로컬: bun run test:visual:docker(갱신은 -- --update-snapshots), CI: 같은 이미지의 컨테이너에서 bun run check visual

import { defineConfig, devices } from '@playwright/test'

// 앱과 컴포넌트 문서(Histoire)를 서로 다른 포트에 띄웁니다.
const port = Number(process.env.E2E_PORT ?? 4173)
const storyPort = Number(process.env.STORY_PORT ?? port + 1)

export default defineConfig({
  // 테스트 폴더와 파일 이름 규칙, 기준 이미지를 둘 경로
  testDir: './e2e/visual',
  testMatch: '*.visual.ts',
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFileName}/{projectName}/{arg}{ext}',
  fullyParallel: true,
  // 스토리 샌드박스가 큰 번들을 받다 늦게 그려지는 경우가 있어 CI에서 한 번 다시 시도합니다(차이가 남으면 다시 해도 실패).
  retries: process.env.CI ? 1 : 0,
  // CI에서는 차이 이미지를 볼 수 있는 HTML 보고서도 남깁니다.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report-visual' }]] : 'list',
  expect: {
    // 글자 가장자리의 안티에일리어싱 차이는 넘기고, 배치·색이 바뀐 것만 잡습니다(다른 화소 0.2%까지 허용).
    toHaveScreenshot: { maxDiffPixelRatio: 0.002, threshold: 0.2, animations: 'disabled', caret: 'hide', scale: 'css' },
  },
  // 찍을 때마다 같은 결과가 나오도록 언어·시간대를 고정하고 연출을 끕니다.
  // serviceWorkers: 'block' → 서비스 워커(오프라인 저장)가 저장해 둔 옛 응답이 끼어들지 않게 막습니다.
  use: { trace: 'retain-on-failure', locale: 'ko-KR', timezoneId: 'UTC', reducedMotion: 'reduce', serviceWorkers: 'block' },
  // 화면은 데스크톱·모바일로, 스토리는 Histoire 서버에서 찍습니다.
  projects: [
    {
      name: 'desktop',
      testMatch: 'screens.visual.ts',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, baseURL: `http://localhost:${port}` },
    },
    { name: 'mobile', testMatch: 'screens.visual.ts', use: { ...devices['Pixel 7'], baseURL: `http://localhost:${port}` } },
    {
      name: 'histoire',
      testMatch: 'stories.visual.ts',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, baseURL: `http://localhost:${storyPort}` },
    },
  ],
  // 앱 미리보기 서버와 Histoire 미리보기 서버
  webServer: [
    {
      command: `bunx vite preview --port ${port} --strictPort`,
      url: `http://localhost:${port}`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    {
      command: `bunx vite preview --outDir .histoire/dist --port ${storyPort} --strictPort`,
      url: `http://localhost:${storyPort}`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
})
