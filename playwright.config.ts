// Playwright E2E 설정입니다. 빌드한 앱(dist)을 미리보기 서버로 띄워 데스크톱·모바일 두 크기로 검사합니다.

import { defineConfig, devices } from '@playwright/test'

// 다른 서버가 4173을 쓰고 있으면 E2E_PORT=4300 bun run test:e2e처럼 빈 포트를 줍니다(CI는 기본값).
const port = Number(process.env.E2E_PORT ?? 4173)
const baseURL = `http://localhost:${port}`

export default defineConfig({
  // 테스트 폴더
  testDir: './e2e',
  // 파일 안의 테스트도 동시에 돌립니다.
  fullyParallel: true,
  // CI에서는 한 번 다시 시도합니다(일시적인 흔들림 대비).
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  // page.goto('/control')처럼 상대 주소를 쓸 수 있게 기준 주소를 정하고, 실패하면 추적 기록을 남깁니다.
  // serviceWorkers: 'block' → 서비스 워커(오프라인 저장)를 막습니다. 저장해 둔 응답이 끼어들면 요청을 가로채는 테스트가 흔들리므로,
  // 서비스 워커는 전용 테스트(e2e/pwa.spec.ts)에서만 켭니다.
  use: { baseURL, trace: 'retain-on-failure', serviceWorkers: 'block' },
  // 같은 테스트를 데스크톱(1440×900)과 모바일(Pixel 7)로 돌립니다.
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  // 테스트 전에 미리보기 서버를 띄웁니다. 로컬에서는 이미 떠 있는 서버를 다시 씁니다.
  webServer: { command: `bunx vite preview --port ${port} --strictPort`, url: baseURL, reuseExistingServer: !process.env.CI },
})
