// ofetch: 브라우저 기본 fetch를 감싼 작은 라이브러리입니다. 응답이 2xx가 아니면 알아서 예외를 던져 줍니다.
import { ofetch } from 'ofetch'

// getJson에 넘길 수 있는 선택 옵션의 모양(타입)입니다.
export interface GetJsonOptions {
  // 요청을 도중에 멈추는 신호입니다. Vue Query의 queryFn이 주는 signal이나 시간 제한 신호를 넣습니다.
  signal?: AbortSignal
}

// JSON 주소를 받아 본문을 돌려주는 함수입니다.
// - 응답이 2xx가 아니거나, 네트워크가 끊겼거나, 본문이 비었거나, JSON이 아니면 "실패(예외)"로 끝납니다.
// - 본문의 모양까지는 확인하지 않습니다. 외부에서 온 값은 받는 쪽이 검사 함수로 걸러 써야 합니다.
// - <T = unknown>: 호출하는 쪽이 본문 타입을 정할 수 있고, 정하지 않으면 "모르는 값(unknown)"으로 둡니다.
export async function getJson<T = unknown>(url: string, { signal }: GetJsonOptions = {}): Promise<T> {
  // 실제 요청을 보내고 응답 본문이 올 때까지 기다립니다(await).
  const body = await ofetch<T, 'json'>(url, {
    // 응답을 JSON으로 해석하라고 알려 줍니다.
    responseType: 'json',
    // ofetch의 기본 해석기(destr)는 JSON이 아닌 본문을 조용히 문자열로 넘깁니다.
    // 우리는 그런 본문을 "실패"로 보고 싶으므로, 형식이 틀리면 예외를 던지는 JSON.parse를 직접 지정합니다.
    parseResponse: JSON.parse,
    // 다시 시도는 Vue Query(retry 옵션)가 맡습니다. 두 곳에서 겹쳐 재시도하지 않게 ofetch 쪽은 끕니다.
    retry: 0,
    // 멈춤 신호를 그대로 전달합니다. 신호가 오면 요청이 취소됩니다.
    signal,
  })
  // 본문이 비어 있으면 ofetch가 undefined를 돌려줍니다. 빈 응답도 실패로 다룹니다.
  if (body === undefined) throw new Error(`Empty JSON response: ${url}`)
  // 여기까지 왔다면 정상적인 JSON 본문입니다.
  return body
}

// "ms 밀리초가 지나면 멈추는 신호"를 만듭니다. 이미 가진 signal이 있으면 둘 중 먼저 오는 쪽에 멈춥니다.
export function withTimeout(ms: number, signal?: AbortSignal): AbortSignal {
  // AbortSignal.timeout: 정해진 시간이 지나면 스스로 abort되는 신호를 만드는 표준 API입니다.
  const timeout = AbortSignal.timeout(ms)
  // AbortSignal.any: 여러 신호 중 하나라도 멈추면 같이 멈추는 신호를 만드는 표준 API입니다(멈춘 이유 reason도 그대로 이어받음).
  // 예전에는 AbortController를 만들고 이벤트를 직접 이어 붙여야 했지만, 이제 한 줄이면 됩니다.
  return signal ? AbortSignal.any([signal, timeout]) : timeout
}
