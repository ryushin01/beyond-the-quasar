// Histoire(컴포넌트 문서)가 스토리를 그리기 전에 실행하는 준비 파일입니다. 앱(main.ts)과 같은 글꼴·스타일·플러그인을 갖춰 줍니다.
// 글꼴: 영문 제목·본문은 Saira Condensed, 한글은 에이투지체, 좌표·시각은 Roboto Mono(영문·숫자)와 나눔고딕코딩(한글)
import '@fontsource/saira-condensed/latin-300.css'
import '@fontsource/saira-condensed/latin-400.css'
import '@fontsource/saira-condensed/latin-500.css'
import '@fontsource/saira-condensed/latin-600.css'
import '@fontsource/saira-condensed/latin-700.css'
import '@fontsource/saira-condensed/latin-800.css'
import './styles/fonts/a2z.css'
import './styles/fonts/a2z-rest.css'
import '@fontsource-variable/roboto-mono/index.css'
import './styles/fonts/btq-coding.css'
import '@fontsource/nanum-gothic-coding/400.css'
import '@fontsource/nanum-gothic-coding/700.css'
// Quasar 컴포넌트 스타일 → UnoCSS 유틸리티 → 전역 스타일 순서로 불러옵니다(뒤에 온 것이 우선).
import './styles/quasar.sass'
import 'virtual:uno.css'
import './styles/global.css'

import { defineSetupVue3 } from '@histoire/plugin-vue'
import { VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia } from 'pinia'
import { Notify, Quasar } from 'quasar'
import iconSet from 'quasar/icon-set/svg-material-symbols-sharp'
import { createMemoryHistory, createRouter } from 'vue-router'

import { i18n } from '@/shared/i18n'

// 스토리마다 만들어지는 Vue 앱에 플러그인을 설치합니다.
export const setupVue3 = defineSetupVue3(({ app }) => {
  // 문서는 어두운 테마로 보여 줍니다.
  document.documentElement.dataset.theme = 'dark'
  app.use(createPinia())
  app.use(i18n)
  app.use(VueQueryPlugin)
  app.use(Quasar, { plugins: { Notify }, iconSet, config: { dark: true } })
  // 주소창을 바꾸지 않는 메모리 라우터. 어떤 주소든 빈 화면으로 받아, RouterLink를 쓰는 컴포넌트가 오류 없이 그려지게 합니다.
  app.use(createRouter({ history: createMemoryHistory(), routes: [{ path: '/:all(.*)*', component: { render: () => null } }] }))
})
