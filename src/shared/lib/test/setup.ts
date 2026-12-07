// 모든 단위 테스트 파일이 시작되기 전에 한 번씩 실행되는 준비 파일입니다(vite.config.ts의 test.setupFiles).
// config: Vue Test Utils의 전역 설정(모든 mount에 공통으로 넣을 플러그인 등)
import { config } from '@vue/test-utils'
// Quasar 본체와 알림(Notify) 플러그인
import { Notify, Quasar } from 'quasar'
// 파일의 모든 테스트가 끝난 뒤 실행할 일을 등록하는 함수
import { afterAll } from 'vitest'

// Node 26에는 전역 localStorage가 생겨 jsdom의 것을 가립니다. 헷갈리지 않게 메모리 구현 하나로 통일합니다.
const memory = new Map<string, string>()
// Storage 인터페이스(브라우저 localStorage의 모양)를 Map으로 구현합니다.
const storage: Storage = {
  // 저장된 항목 수
  get length() {
    return memory.size
  },
  // 전부 지우기
  clear: () => memory.clear(),
  // 읽기(없으면 null)
  getItem: (key) => memory.get(key) ?? null,
  // n번째 키 이름
  key: (index) => [...memory.keys()][index] ?? null,
  // 지우기(void: 돌려주는 값을 버려 타입을 맞춤)
  removeItem: (key) => void memory.delete(key),
  // 쓰기(진짜 localStorage처럼 항상 글자로 저장)
  setItem: (key, value) => void memory.set(key, String(value)),
}
// 전역과 window 양쪽의 localStorage를 위 구현으로 바꿉니다.
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
Object.defineProperty(window, 'localStorage', { value: storage, configurable: true })

// jsdom에는 matchMedia(미디어 쿼리 검사)가 없습니다. "항상 일치하지 않음"으로 답하는 가짜를 넣습니다.
window.matchMedia ||= ((query: string) => ({
  matches: false,
  media: query,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
  onchange: null,
  dispatchEvent: () => false,
})) as unknown as typeof window.matchMedia

// jsdom은 스크롤과 캔버스를 구현하지 않아 부를 때마다 경고를 찍습니다. 테스트에서는 아무 일도 하지 않게 합니다.
// 그림을 확인하는 테스트는 각자 getContext를 기록용 캔버스(recording-canvas.ts)로 바꿔 씁니다.
window.scrollTo = () => {}
HTMLCanvasElement.prototype.getContext = () => null

// 요소 크기 변화를 알려 주는 ResizeObserver도 jsdom에 없어 빈 구현을 넣습니다.
globalThis.ResizeObserver ||= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// 앱의 GSAP 모듈은 matchMedia가 있으면 ScrollTrigger를 등록하고, 등록된 ScrollTrigger는 250ms마다 도는 타이머를 켭니다.
// 테스트 파일이 끝나 jsdom을 정리한 뒤에 그 타이머가 돌면 requestAnimationFrame이 없어 가끔 오류가 납니다.
// 그래서 모든 파일에서 똑같이 등록해 두고, 파일이 끝날 때 끕니다(위의 matchMedia 대체가 먼저 있어야 해서 여기서 동적 import).
const { ScrollTrigger } = await import('../../motion/gsap')
afterAll(() => ScrollTrigger.disable())

// i18n도 저장소·matchMedia 준비가 끝난 뒤에 불러옵니다.
const { i18n } = await import('../../i18n')
// 테스트는 한국어 문구를 기준으로 씁니다.
i18n.global.locale.value = 'ko'
// 모든 mount에 Quasar(알림 포함)와 i18n을 자동으로 설치합니다.
config.global.plugins = [[Quasar, { plugins: { Notify } }], i18n]
