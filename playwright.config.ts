import { defineConfig, devices } from '@playwright/test'

// 다른 서버가 4173을 쓰고 있으면 `E2E_PORT=4300 bun run test:e2e`처럼 빈 포트를 줍니다(CI는 기본값).
const port = Number(process.env.E2E_PORT ?? 4173)
const baseURL = `http://localhost:${port}`

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: { command: `bunx vite preview --port ${port} --strictPort`, url: baseURL, reuseExistingServer: !process.env.CI },
})
