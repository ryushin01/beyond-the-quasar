import { defineConfig } from 'cypress'

// Cypress 설정입니다. 컴포넌트 테스트만 씁니다.
// 화면 흐름(E2E)은 Playwright가 맡고, Cypress는 jsdom이 그리지 못하는 캔버스·WebGL 컴포넌트를 실제 브라우저에서 띄워 확인합니다.
export default defineConfig({
  component: {
    // Vue + Vite로 컴포넌트를 띄웁니다(앱의 vite.config.ts를 그대로 씀).
    devServer: { framework: 'vue', bundler: 'vite' },
    // 테스트 파일(*.cy.ts), 준비 파일, 컴포넌트를 올릴 HTML
    specPattern: 'src/**/*.cy.ts',
    supportFile: 'cypress/support/component.ts',
    indexHtmlFile: 'cypress/support/component-index.html',
    // 브라우저 화면 크기. 영상은 남기지 않습니다.
    viewportWidth: 1100,
    viewportHeight: 760,
    video: false,
  },
})
