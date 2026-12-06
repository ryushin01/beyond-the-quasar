// 영문(제목·본문) Saira Condensed, 한글 에이투지체, 좌표·시각 Roboto Mono(영문·숫자)·나눔고딕코딩(한글)
import '@fontsource/saira-condensed/latin-300.css'
import '@fontsource/saira-condensed/latin-400.css'
import '@fontsource/saira-condensed/latin-500.css'
import '@fontsource/saira-condensed/latin-600.css'
import '@fontsource/saira-condensed/latin-700.css'
import '@fontsource/saira-condensed/latin-800.css'
import '@/app/styles/fonts/a2z.css'
import '@/app/styles/fonts/a2z-rest.css'
import '@fontsource-variable/roboto-mono/index.css'
import '@/app/styles/fonts/btq-coding.css'
import '@fontsource/nanum-gothic-coding/400.css'
import '@fontsource/nanum-gothic-coding/700.css'
import '@/app/styles/quasar.sass'
import 'virtual:uno.css'
import '@/app/styles/global.css'

import { VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from 'cypress/vue'
import { createPinia, setActivePinia } from 'pinia'
import { Quasar } from 'quasar'
import iconSet from 'quasar/icon-set/svg-material-symbols-sharp'

import { i18n } from '@/shared/i18n'

type MountParams = Parameters<typeof mount>

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      /** 앱과 같은 플러그인(Pinia, i18n, Quasar, Vue Query)을 붙여 컴포넌트를 띄웁니다. */
      mount(component: MountParams[0], options?: MountParams[1]): Chainable
    }
  }
}

Cypress.Commands.add('mount', (component, options = {}) => {
  // 테스트마다 새 저장소로 시작해 앞 테스트의 필터나 시계가 남지 않게 합니다.
  const pinia = createPinia()
  setActivePinia(pinia)
  i18n.global.locale.value = 'ko'
  return mount(component, {
    ...options,
    global: {
      ...options.global,
      plugins: [...(options.global?.plugins ?? []), pinia, i18n, VueQueryPlugin, [Quasar, { iconSet, config: { dark: true } }]],
    },
  })
})
