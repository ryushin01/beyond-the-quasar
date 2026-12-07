// 화면 주소를 한곳에 모아 둔 표입니다. 주소를 문자열로 여기저기 적으면 오타가 나기 쉬워 이름으로 꺼내 씁니다.
export const ROUTES = {
  // 홈(첫 화면)
  home: '/',
  // 위성 관제
  control: '/control',
  // 위성 카탈로그
  catalog: '/catalog',
  // 천체 관측
  observatory: '/observatory',
  // 우주에서 지구를 보다
  earth: '/earth',
  // 이벤트
  event: '/event',
  galaxy: '/galaxy',
  // as const: 값을 "그냥 string"이 아니라 '/control' 같은 정확한 글자 타입으로 고정합니다(실수로 바꾸는 것도 막음).
} as const

// 컴포넌트 문서(Histoire) 주소입니다. 아래 순서로 정합니다.
// 1) 환경 변수 VITE_HISTOIRE_URL이 있으면 그 값
// 2) 개발 중(DEV)이면 `bun run story:dev`가 띄우는 로컬 주소
// 3) 배포본이면 앱과 함께 올린 정적 문서 주소
// ?? 는 "왼쪽이 null/undefined일 때만 오른쪽을 쓴다"는 뜻입니다.
export const HISTOIRE_URL: string =
  import.meta.env.VITE_HISTOIRE_URL ?? (import.meta.env.DEV ? 'http://localhost:6006/' : '/histoire/index.html')
