// 이벤트 화면의 장(章) 목록입니다. 이 순서로 스크롤합니다: 신호 → 일정 → 지평선 → 귀환
export const CHAPTERS = ['signal', 'calendar', 'horizon', 'return'] as const

// 장 이름의 타입
export type Chapter = (typeof CHAPTERS)[number]

// 장의 구역 요소에 붙일 id(예: event-calendar). 목차에서 이동할 때 이 id로 찾습니다.
export const sectionId = (chapter: Chapter): string => `event-${chapter}`
