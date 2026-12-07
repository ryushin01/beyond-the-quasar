// Sentry에서 "쓰는 함수만" 골라 다시 내보냅니다.
// 이렇게 이름을 지정해 두면 번들러가 나머지(세션 리플레이·피드백 창 등)를 빼 주어(tree-shaking) 번들이 가벼워집니다.
// 이 파일은 monitoring/index.ts가 동적 import로 늦게 불러오므로, DSN이 없는 배포에서는 아예 내려받지 않습니다.
export { captureException, captureMessage, init, withScope } from '@sentry/browser'
