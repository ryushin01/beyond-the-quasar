// watch: 반응형 값이 바뀔 때마다 함수를 실행해 주는 Vue 기능입니다.
import { watch } from 'vue'
// createI18n: 다국어(번역) 기능을 만드는 vue-i18n의 시작 함수입니다.
import { createI18n } from 'vue-i18n'

// localStorage를 안전하게 읽고 쓰는 도우미와 "허용 목록 검사" 함수입니다.
import { isOneOf, readStorage, writeStorage } from '../lib/storage'
// 영어 문구 모음
import en from './locales/en.json'
// 한국어 문구 모음
import ko from './locales/ko.json'

// 이 앱이 지원하는 언어 목록입니다. as const로 'ko' | 'en' 두 글자만 허용되게 고정합니다.
export const LOCALES = ['ko', 'en'] as const
// 위 목록에서 타입을 뽑아냅니다. 결과는 'ko' | 'en' 입니다.
export type Locale = (typeof LOCALES)[number]
// 한국어 파일의 모양을 문구 타입의 기준으로 삼습니다(영어 파일에 빠진 키가 있으면 타입 오류로 알 수 있음).
export type Messages = typeof ko

// localStorage에 언어를 저장할 때 쓰는 이름표(키)입니다.
const STORAGE_KEY = 'btq:locale'

// 처음 보여 줄 언어를 정합니다.
// - 저장된 값이 있고 허용 목록(LOCALES)에 들면 그 값을 씁니다.
// - 없으면 브라우저 언어가 영어로 시작할 때만 'en', 나머지는 'ko'입니다.
const initial = readStorage<Locale>(STORAGE_KEY, navigator.language?.startsWith('en') ? 'en' : 'ko', isOneOf(LOCALES))

// 앱 전체가 함께 쓰는 i18n 인스턴스입니다.
export const i18n = createI18n<[Messages], Locale, false>({
  // legacy: false → Composition API 방식(useI18n)으로 씁니다.
  legacy: false,
  // 처음 언어
  locale: initial,
  // 어떤 문구가 현재 언어에 없으면 영어 문구로 대신합니다.
  fallbackLocale: 'en',
  // 언어별 문구 모음
  messages: { ko, en },
})

// 언어가 바뀔 때마다 <html lang="…">과 저장소를 맞추는 감시를 시작합니다. 앱이 켜질 때 한 번 부릅니다.
export function syncDocumentLanguage(): void {
  watch(
    // 지켜볼 대상: 현재 언어
    i18n.global.locale,
    (locale) => {
      // 화면 낭독기와 브라우저가 언어를 알 수 있게 <html lang>을 바꿉니다.
      document.documentElement.lang = locale
      // 다음에 다시 열어도 같은 언어로 보이게 저장합니다.
      writeStorage(STORAGE_KEY, locale)
    },
    // immediate: true → 바뀔 때뿐 아니라 지금 값으로도 즉시 한 번 실행합니다.
    { immediate: true },
  )
}
