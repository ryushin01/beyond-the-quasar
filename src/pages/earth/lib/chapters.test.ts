// chapters 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 스크롤 위치로 지금 장(章)을 고르는 계산, 글자 나누기, 장 구성을 확인합니다.

import { describe, expect, it } from 'vitest'

import { activeChapter, CHAPTER_LINKS, CHAPTERS, sectionId, splitWords } from './chapters'

describe('activeChapter', () => {
  it('화면 한 칸마다 다음 장으로 넘어가고, 반 칸을 넘기면 다음 장을 고른다', () => {
    expect(activeChapter(0, 900)).toBe(0)
    expect(activeChapter(449, 900)).toBe(0)
    expect(activeChapter(451, 900)).toBe(1)
    expect(activeChapter(900 * 3, 900)).toBe(3)
  })

  it('처음과 끝을 넘으면 첫 장·마지막 장에 머문다', () => {
    expect(activeChapter(-300, 900)).toBe(0)
    expect(activeChapter(900 * 20, 900)).toBe(CHAPTERS.length - 1)
  })

  it('화면 높이를 모르면 첫 장으로 둔다', () => {
    expect(activeChapter(1200, 0)).toBe(0)
  })
})

describe('splitWords', () => {
  it('낱말 단위로 묶은 뒤 글자로 나눈다(한글 포함)', () => {
    expect(splitWords('우주에서 지구를')).toEqual([
      ['우', '주', '에', '서'],
      ['지', '구', '를'],
    ])
    expect(splitWords('  Earth   view ')).toEqual([
      ['E', 'a', 'r', 't', 'h'],
      ['v', 'i', 'e', 'w'],
    ])
  })
})

describe('장 구성', () => {
  it('참고 사이트처럼 여섯 장이고, 구역 id가 겹치지 않는다', () => {
    expect(CHAPTERS).toHaveLength(6)
    expect(new Set(CHAPTERS.map(sectionId)).size).toBe(6)
  })

  it('이동 단추는 앱 안의 화면으로만 간다', () => {
    for (const to of Object.values(CHAPTER_LINKS)) expect(to).toMatch(/^\/(control|catalog|observatory)$/)
  })
})
