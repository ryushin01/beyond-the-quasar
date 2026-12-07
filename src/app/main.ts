// 앱의 진입점입니다. index.html이 이 파일을 불러오면서 모든 것이 시작됩니다.
// 스타일: Quasar 컴포넌트 → UnoCSS 유틸리티 → 전역 스타일 순서(뒤에 온 것이 우선)
import './styles/quasar.sass'
import 'virtual:uno.css'
import './styles/global.css'

import { createApp } from 'vue'

import App from './App.vue'
import { initMonitoring, reportError } from './monitoring'
import { registerOfflineCache } from './offline'
import { installProviders } from './providers'

// 오류·성능 모니터링을 먼저 켭니다(화면을 그리는 중에 나는 오류도 잡으려고).
initMonitoring()

const app = createApp(App)
// Vue가 잡은 컴포넌트 오류는 전역 오류 이벤트로 올라가지 않으므로 직접 보냅니다. 콘솔에도 그대로 남깁니다.
app.config.errorHandler = (error) => {
  console.error(error)
  reportError(error)
}
// 상태 관리·번역·라우터 등을 설치하고 화면에 붙입니다.
installProviders(app)
app.mount('#app')

// [성능] 웹 글꼴 선언(styles/fonts.css)은 첫 화면을 막지 않게, 화면을 그린 뒤 따로 받습니다(동적 import).
// 그 사이에는 global.css에 적어 둔 대체 글꼴로 보입니다.
void import('./styles/fonts.css')

// 오프라인 저장(서비스 워커)을 켭니다. 프로덕션 빌드에서만, 첫 화면을 다 받은 뒤에 등록됩니다.
registerOfflineCache()
