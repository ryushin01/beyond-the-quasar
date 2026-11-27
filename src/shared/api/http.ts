import { ofetch } from 'ofetch'

export interface GetJsonOptions {
  /** 요청을 멈출 신호(Vue Query `queryFn`의 `signal`, 시간 제한 등) */
  signal?: AbortSignal
}

/**
 * JSON 주소를 받아 본문을 돌려줍니다. 응답이 2xx가 아니거나, 네트워크가 끊겼거나, 본문이 비었거나 JSON이 아니면 실패합니다.
 * 다시 시도는 Vue Query(`retry`)에 맡기므로 ofetch의 자동 재시도(기본 1회)는 끕니다.
 * 본문 형식은 확인하지 않으므로 외부 입력은 받는 쪽에서 검사 함수로 걸러 씁니다.
 */
export async function getJson<T = unknown>(url: string, { signal }: GetJsonOptions = {}): Promise<T> {
  const body = await ofetch<T, 'json'>(url, {
    responseType: 'json',
    // ofetch 기본 해석(destr)은 JSON이 아닌 본문을 문자열로 넘기므로, `response.json()`처럼 실패하게 JSON.parse를 씁니다.
    parseResponse: JSON.parse,
    retry: 0,
    signal,
  })
  // 빈 본문은 ofetch가 undefined로 돌려주므로 `response.json()`처럼 실패로 봅니다.
  if (body === undefined) throw new Error(`Empty JSON response: ${url}`)
  return body
}

/** `signal`이 멈추거나 `ms`가 지나면 멈추는 신호. `signal`이 없으면 시간 제한만 겁니다. */
export function withTimeout(ms: number, signal?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(ms)
  if (!signal) return timeout
  const controller = new AbortController()
  for (const source of [signal, timeout]) {
    if (source.aborted) {
      controller.abort(source.reason)
      break
    }
    source.addEventListener('abort', () => controller.abort(source.reason), { once: true })
  }
  return controller.signal
}
