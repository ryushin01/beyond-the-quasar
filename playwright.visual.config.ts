import { defineConfig, devices } from '@playwright/test'

// 시각 회귀(toHaveScreenshot). 글자 렌더링이 운영체제마다 달라 기준 이미지는 Linux(Playwright 공식 Docker 이미지)에서만 만들고 비교합니다.
// 로컬: `bun run test:visual:docker`(갱신은 `-- --update-snapshots`), CI: 같은 이미지의 컨테이너에서 `bun run check visual`.
const port = Number(process.env.E2E_PORT ?? 4173)
const storyPort = Number(process.env.STORY_PORT ?? port + 1)

export default defineConfig({
  testDir: './e2e/visual',
  testMatch: '*.visual.ts',
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFileName}/{projectName}/{arg}{ext}',
  fullyParallel: true,
  // 스토리 샌드박스가 큰 번들을 받다 늦게 그려지는 경우가 있어 CI에서 한 번 다시 시도합니다(차이가 남으면 다시 해도 실패).
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report-visual' }]] : 'list',
  expect: {
    // 글리프 가장자리의 안티에일리어싱 차이는 넘기고, 배치·색이 바뀐 것만 잡습니다.
    toHaveScreenshot: { maxDiffPixelRatio: 0.002, threshold: 0.2, animations: 'disabled', caret: 'hide', scale: 'css' },
  },
  use: { trace: 'retain-on-failure', locale: 'ko-KR', timezoneId: 'UTC', reducedMotion: 'reduce' },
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
