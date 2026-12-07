// 뒤섞을 때 보여 줄 기호 목록입니다(I·O·W처럼 헷갈리거나 폭이 큰 글자는 뺐습니다).
const GLYPHS = '01/\\<>[]+×—ABCDEFGHJKLMNPQRSTUVXYZ'

// 글자를 무작위 기호에서 원래 글자로, 왼쪽부터 차례로 되돌리는 효과입니다(호버 연출).
// 화면 낭독기가 읽지 않는 표시 전용 요소에만 씁니다. 돌려받은 함수를 부르면 바로 멈추고 원래 글자로 돌아갑니다.
export function scramble(element: HTMLElement, text: string, durationMs = 450): () => void {
  // 시작 시각
  const start = performance.now()
  // 예약한 프레임 번호(취소할 때 필요)
  let frame = 0
  // 매 프레임 실행되는 함수
  const step = (now: number): void => {
    // 진행률 0~1
    const progress = Math.min(1, (now - start) / durationMs)
    // 진행률만큼 앞쪽 글자는 원래대로 보여 줍니다.
    const revealed = Math.floor(progress * text.length)
    let output = text.slice(0, revealed)
    // 나머지 글자는 무작위 기호로 채웁니다. 공백은 그대로 두어 낱말 모양을 유지합니다.
    for (let i = revealed; i < text.length; i += 1) {
      output += text[i] === ' ' ? ' ' : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
    }
    element.textContent = output
    // 끝나지 않았으면 다음 프레임을 예약합니다.
    if (progress < 1) frame = requestAnimationFrame(step)
  }
  // 첫 프레임 예약
  frame = requestAnimationFrame(step)
  // 중단 함수: 예약을 취소하고 글자를 원래대로 돌려놓습니다.
  return () => {
    cancelAnimationFrame(frame)
    element.textContent = text
  }
}
