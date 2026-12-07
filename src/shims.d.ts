// 타입 정보가 없는 모듈에 타입을 붙여 주거나, 라이브러리의 타입에 이 앱의 내용을 덧붙이는 "선언 파일"입니다.
// 실행되는 코드는 없고, TypeScript 검사기만 읽습니다.

// Quasar의 SVG 아이콘 묶음(패키지에 타입 선언이 없음)
declare module 'quasar/icon-set/svg-material-symbols-sharp' {
  import type { QuasarIconSet } from 'quasar'
  const iconSet: QuasarIconSet
  export default iconSet
}

// 세계 지도 데이터(JSON). 무엇이 들었는지 모르는 값(unknown)으로 받고, 쓰는 쪽에서 지도 타입으로 알려 줍니다.
declare module 'world-atlas/land-110m.json' {
  const topology: unknown
  export default topology
}

// Vue Router의 라우트 meta에 이 앱이 쓰는 필드를 덧붙입니다. 이렇게 해 두면 route.meta.title의 타입과 자동 완성이 생깁니다.
declare module 'vue-router' {
  interface RouteMeta {
    // 문서 제목의 번역 키
    title?: string
    // 화면 설명의 번역 키. <meta name="description">에 들어갑니다.
    description?: string
    // 화면 높이에 꽉 찬 콘솔 화면인지(관제). 바닥글을 두지 않고 문서 단추 위치를 옮깁니다.
    console?: boolean
  }
}

// 이 앱이 읽는 환경 변수의 이름과 타입입니다. 적어 두면 import.meta.env.VITE_…를 쓸 때 타입 단언(as)이 필요 없습니다.
// [보안] VITE_로 시작하는 값은 클라이언트 번들에 그대로 들어갑니다. 비밀값을 넣으면 안 됩니다.
declare global {
  interface ImportMetaEnv {
    // Sentry 주소(없으면 Sentry를 쓰지 않음)
    readonly VITE_SENTRY_DSN?: string
    // 배포 판 이름(Sentry에 함께 보냄)
    readonly VITE_RELEASE?: string
    // 컴포넌트 문서(Histoire) 주소를 바꾸고 싶을 때
    readonly VITE_HISTOIRE_URL?: string
  }
}

// 이 줄이 있어야 파일이 "모듈"로 취급되어, 위의 declare module이 기존 타입을 덮어쓰지 않고 덧붙입니다.
export {}
