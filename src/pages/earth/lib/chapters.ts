import { ROUTES } from '@/shared/config'

// 「우주에서 지구를 보다」 화면의 장(章) 목록입니다. 이 순서대로 스크롤하고, 배경 셰이더의 장면 번호도 이 순서를 따릅니다.
// 궤도 → 관측 → 연결 → 정밀 → 목적 → 유산
export const CHAPTERS = ['orbit', 'observe', 'network', 'precision', 'purpose', 'legacy'] as const

// 장 이름의 타입: 'orbit' | 'observe' | …
export type Chapter = (typeof CHAPTERS)[number]

// 장마다 붙는 이동 단추의 목적지입니다. Partial이라 없는 장도 있을 수 있고, 그런 장은 글만 보여 줍니다.
export const CHAPTER_LINKS: Partial<Record<Chapter, string>> = {
  orbit: ROUTES.control,
  observe: ROUTES.catalog,
  precision: ROUTES.observatory,
  legacy: ROUTES.control,
}

// 장의 구역 요소에 붙일 id(예: earth-orbit). 목차에서 이동할 때 이 id로 찾습니다.
export const sectionId = (chapter: Chapter): string => `earth-${chapter}`

// 스크롤 위치로 지금 보여 줄 장의 순번을 고릅니다.
// 장마다 화면 한 칸 높이를 차지하므로, 스크롤한 양을 화면 높이로 나눠 반올림하면 됩니다(반 칸을 넘기면 다음 장).
// 화면 높이를 아직 모르면(0) 첫 장으로 둡니다.
export function activeChapter(scrollTop: number, viewport: number, count: number = CHAPTERS.length): number {
  if (viewport <= 0 || count <= 0) return 0
  const index = Math.round(scrollTop / viewport)
  // 0 ~ (마지막 순번) 사이로 가둡니다.
  return Math.min(count - 1, Math.max(0, index))
}

// 제목을 "낱말 → 글자"의 2단 배열로 나눕니다.
// 글자마다 따로 나타나는 연출을 하되, 줄바꿈은 낱말 단위로만 일어나게 하려고 낱말로 묶어 둡니다.
export function splitWords(text: string): string[][] {
  return (
    text
      .split(/\s+/)
      // 빈 조각(앞뒤 공백 때문에 생김)을 걸러 냅니다.
      .filter(Boolean)
      // Array.from(글자열): 이모지처럼 긴 글자도 쪼개지지 않게 글자 단위로 나눕니다.
      .map((word) => Array.from(word))
  )
}
