import { ROUTES } from '@/shared/config'

/** 「우주에서 지구를 보다」의 장(章). 이 순서로 스크롤하고, 배경 셰이더의 장면 번호도 이 순서를 따릅니다. */
export const CHAPTERS = ['orbit', 'observe', 'network', 'precision', 'purpose', 'legacy'] as const

export type Chapter = (typeof CHAPTERS)[number]

/** 장마다 붙는 이동 단추. 없는 장은 글만 보여 줍니다. */
export const CHAPTER_LINKS: Partial<Record<Chapter, string>> = {
  orbit: ROUTES.control,
  observe: ROUTES.catalog,
  precision: ROUTES.observatory,
  legacy: ROUTES.control,
}

export const sectionId = (chapter: Chapter): string => `earth-${chapter}`

/**
 * 스크롤 위치로 지금 보여 줄 장을 고릅니다. 장마다 화면 한 칸 높이를 차지하며, 반 칸을 넘기면 다음 장으로 넘어갑니다.
 * 화면 높이를 모르면(0) 첫 장으로 둡니다.
 */
export function activeChapter(scrollTop: number, viewport: number, count: number = CHAPTERS.length): number {
  if (viewport <= 0 || count <= 0) return 0
  const index = Math.round(scrollTop / viewport)
  return Math.min(count - 1, Math.max(0, index))
}

/**
 * 제목을 낱말·글자로 나눕니다. 글자마다 따로 나타나게 하되, 줄바꿈은 낱말 단위로만 일어나게 낱말로 묶습니다.
 */
export function splitWords(text: string): string[][] {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => Array.from(word))
}
