import presetWind4 from '@unocss/preset-wind4'
import { defineConfig } from 'unocss'

// UnoCSS 설정입니다. 템플릿에 쓴 유틸리티 클래스(flex, gap-3 등)만 골라 CSS로 만들어 줍니다.
export default defineConfig({
  presets: [
    // Tailwind 4와 같은 문법. 초기화 CSS(reset)는 Quasar가 담당하므로 끕니다.
    presetWind4({ preflights: { reset: false } }),
  ],
  // 클래스를 찾을 파일: .vue와 .ts(스토리·테스트는 뺌 → 쓰지 않는 CSS가 번들에 들어가지 않게)
  content: { pipeline: { include: [/\.(vue|ts)($|\?)/], exclude: [/\.story\.vue/, /\.test\.ts/] } },
  theme: {
    // 색 이름을 전역 CSS 변수에 잇습니다. text-muted, border-line처럼 쓰고, 테마가 바뀌면 함께 바뀝니다.
    colors: {
      ink: 'var(--ink)',
      paper: 'var(--paper)',
      muted: 'var(--muted)',
      line: 'var(--line)',
      signal: 'var(--signal)',
      alert: 'var(--alert)',
      raised: 'var(--raised)',
    },
    // 글꼴도 변수로
    font: {
      display: 'var(--font-display)',
      mono: 'var(--font-mono)',
    },
  },
  // 자주 쓰는 조합에 이름을 붙입니다.
  shortcuts: {
    'label-mono': 'font-mono text-[0.75rem] uppercase tracking-[0.08em] text-muted',
    'panel-head': 'flex items-center justify-between gap-3 px-4 py-3 border-b border-line',
  },
})
