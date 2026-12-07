import { VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia } from 'pinia'
import { Dark, Notify, Quasar } from 'quasar'
// 아이콘 묶음: 아이콘 글꼴 대신 SVG를 씁니다(쓰는 아이콘만 번들에 들어감).
import iconSet from 'quasar/icon-set/svg-material-symbols-sharp'
import type { App } from 'vue'

import { i18n } from '@/shared/i18n'

import { reloadOnChunkError } from './chunk-reload'
import { router } from './router'

// 앱 전체가 쓰는 플러그인(provider)을 한곳에서 설치합니다.
export function installProviders(app: App): void {
  // Pinia: 전역 상태(스토어)
  app.use(createPinia())
  // vue-i18n: 번역
  app.use(i18n)
  // Vue Router: 주소와 화면 연결
  app.use(router)
  // 새로 배포된 뒤 옛 화면 조각을 못 받으면 새로 고침해 새 빌드를 받게 합니다.
  reloadOnChunkError(router)
  // TanStack Query: 받아 온 데이터의 캐시
  app.use(VueQueryPlugin)
  // Quasar: UI 컴포넌트. 쓰는 플러그인(다크 모드, 알림)만 넣고, 기본은 어두운 테마입니다.
  app.use(Quasar, { plugins: { Dark, Notify }, iconSet, config: { dark: true } })
}
