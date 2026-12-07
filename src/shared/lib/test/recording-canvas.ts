// Node의 해시 도구입니다. 긴 기록을 짧은 지문(해시)으로 줄이는 데 씁니다.
import { createHash } from 'node:crypto'

// 캔버스 2D 문맥을 흉내 내는 "기록용 가짜"를 만듭니다(테스트 전용).
// 진짜로 그리지는 않고, 어떤 함수를 어떤 값으로 불렀는지와 어떤 속성을 바꿨는지를 순서대로 적어 둡니다.
// 그리는 코드를 정리(리팩터링)한 뒤에도 "같은 그림"을 그리는지 이 기록으로 비교합니다.
export function createRecordingContext(): { context: CanvasRenderingContext2D; calls: string[] } {
  // 호출 기록이 순서대로 쌓이는 곳
  const calls: string[] = []
  // fillStyle 같은 속성 값을 담아 둘 곳
  const state: Record<string, unknown> = {}
  // 값을 글자로 바꿉니다. 숫자는 소수 셋째 자리로 반올림해, 기계마다 다른 부동소수 끝자리를 지웁니다.
  const format = (value: unknown): string =>
    JSON.stringify(value, (_key, item: unknown) => (typeof item === 'number' ? Math.round(item * 1000) / 1000 : item))
  // Proxy: 객체에 대한 "읽기·쓰기"를 가로채는 자바스크립트 기능입니다. 어떤 이름이 오든 대응할 수 있습니다.
  const context = new Proxy(state, {
    // 속성을 읽을 때(ctx.fillRect, ctx.fillStyle …)
    get(target, key) {
      // 심벌 키는 다루지 않습니다.
      if (typeof key === 'symbol') return undefined
      // 전에 설정한 속성이면 그 값을 돌려줍니다.
      if (key in target) return target[key]
      // jsdom에는 글꼴이 없으므로 글자 폭은 "글자 수 × 7"이라고 약속합니다.
      if (key === 'measureText') return (text: string) => ({ width: text.length * 7 })
      // 그 밖의 이름은 모두 "그리기 함수"로 보고, 불리면 이름과 인자를 기록하는 함수를 돌려줍니다.
      return (...args: unknown[]) => {
        calls.push(`${key}(${args.map(format).join(',')})`)
      }
    },
    // 속성을 쓸 때(ctx.fillStyle = '#fff' …)
    set(target, key, value: unknown) {
      if (typeof key === 'symbol') return false
      // 값을 기억하고
      target[key] = value
      // "이름=값"으로 기록합니다.
      calls.push(`${key}=${format(value)}`)
      return true
    },
  })
  // 가짜이지만 그리는 코드에는 진짜 문맥인 것처럼 넘겨야 하므로 타입을 바꿔 줍니다(테스트 도구라서 허용).
  return { context: context as unknown as CanvasRenderingContext2D, calls }
}

// 호출 기록을 "몇 번 불렀는지 + 짧은 해시"로 줄입니다. 일부러 그림을 바꿨다면 `bunx vitest -u`로 갱신합니다.
export function fingerprint(calls: readonly string[]): { calls: number; sha256: string } {
  return { calls: calls.length, sha256: createHash('sha256').update(calls.join('\n')).digest('hex').slice(0, 16) }
}
