// Cypress 컴포넌트 테스트가 "캔버스에 무엇인가 그려졌는지, 그림이 바뀌었는지" 확인할 때 쓰는 도우미입니다.

// 2D 캔버스에 그려진 화소의 지문(hash)과, 바탕이 아닌(불투명한) 화소 수를 구합니다.
// 지문이 같으면 같은 그림, 다르면 그림이 바뀐 것입니다.
export function canvasPrint(canvas: HTMLCanvasElement): { hash: number; painted: number } {
  const context = canvas.getContext('2d')
  if (!context) throw new Error('2D 캔버스가 아닙니다')
  // 화소 자료: 화소마다 빨강·초록·파랑·불투명도 네 칸
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
  // FNV-1a 해시의 시작값
  let hash = 2166136261
  let painted = 0
  for (let index = 0; index < data.length; index += 4) {
    // 불투명도가 0보다 크면 그려진 화소
    if ((data[index + 3] as number) > 0) painted += 1
    // 모든 화소를 섞으면 느리므로 7번째 화소마다 지문에 넣습니다.
    if (index % 28 === 0)
      hash = Math.imul(
        hash ^ ((data[index] as number) + ((data[index + 1] as number) << 8) + ((data[index + 3] as number) << 16)),
        16777619,
      )
  }
  // >>> 0: 부호 없는 32비트 정수로 맞춥니다.
  return { hash: hash >>> 0, painted }
}
