import { isNavigationFailure, NavigationFailureType, type RouteLocationNormalized, type Router } from 'vue-router'

import { MINUTE_MS } from '@/shared/lib'

// 새로 고침한 시각들을 적어 두는 키(sessionStorage: 탭을 닫으면 지워짐)
const STORAGE_KEY = 'btq:chunk-reload'
// 직전 새로 고침에서 이 시간(10초) 안에 또 실패하면 새로 고침하지 않습니다(같은 오류로 계속 새로 고침하는 것을 막음).
const RETRY_WINDOW_MS = 10_000
// 실패가 10초보다 조금씩 늦게 되풀이돼도 끝없이 새로 고침하지 않도록, 10분 동안은 최대 MAX_RELOADS번만 합니다.
const BUDGET_WINDOW_MS = 10 * MINUTE_MS
const MAX_RELOADS = 2

// "화면 조각(JS·CSS 파일)을 받지 못한" 오류인지 봅니다. 브라우저마다 문구가 달라 알려진 문구를 모두 확인합니다.
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '')
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|Loading chunk|Loading CSS chunk/i.test(
    message,
  )
}

// 주소를 "같은 출처의 절대 주소"로 바꿉니다. 다른 사이트로 풀리는 주소(//다른.사이트/ 등)는 null을 돌려줍니다.
// [보안] 열린 리다이렉트 방지: 공격자가 만든 주소로 사용자를 보내지 않으려는 것입니다.
// 경로만 돌려주면 /.//다른.사이트/ 같은 값이 다시 다른 출처로 풀릴 수 있어, 출처까지 붙은 완전한 주소를 씁니다.
export function sameOriginUrl(url: string, origin = window.location.origin): string | null {
  try {
    const resolved = new URL(url, origin)
    return resolved.origin === origin ? resolved.href : null
  } catch {
    // 주소로 읽을 수 없는 글자
    return null
  }
}

// 그 주소로 "조심스럽게" 새로 고침합니다. 새로 고침했으면 true
// now와 assign을 인자로 받아 테스트에서 시각과 이동을 가짜로 바꿀 수 있습니다.
export function reloadOnce(url: string, now = Date.now(), assign = (to: string) => window.location.assign(to)): boolean {
  const target = sameOriginUrl(url)
  if (target === null) {
    console.warn('[chunk-reload] 같은 출처의 경로가 아니므로 새로고침하지 않습니다.')
    return false
  }
  try {
    // 최근 10분 안에 새로 고침한 시각들. 예전 형식(숫자 하나)이나 깨진 값은 비어 있는 것으로 봅니다.
    let history: number[] = []
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]')
      history = (Array.isArray(saved) ? saved : [saved]).filter(
        (value): value is number => typeof value === 'number' && now - value < BUDGET_WINDOW_MS,
      )
    } catch {
      history = []
    }
    // 가장 최근 새로 고침 시각
    const last = Math.max(0, ...history)
    // 방금(10초 안) 새로 고침했거나 10분 동안 두 번을 다 썼으면 그만둡니다.
    if (now - last < RETRY_WINDOW_MS || history.length >= MAX_RELOADS) {
      console.warn('[chunk-reload] 새로고침한 뒤에도 화면 조각을 받지 못해 더 새로고침하지 않습니다.')
      return false
    }
    // 실제로 새로 고침할 때만 시각을 남깁니다.
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...history, now]))
  } catch {
    // 시각을 남길 수 없으면(저장소 막힘) 새로 고침 뒤에 반복을 막을 방법이 없으므로 하지 않습니다.
    console.warn('[chunk-reload] 저장소를 쓸 수 없어 반복을 막을 수 없으므로 새로고침하지 않습니다.')
    return false
  }
  assign(target)
  return true
}

// 새로 배포되면 이전 빌드의 화면 조각 파일이 서버에서 사라집니다.
// 탭을 열어 둔 채 아직 받지 않은 화면으로 가면 조각을 못 받아 빈 화면이 되므로, 그 주소로 새로 고침해 새 빌드를 받게 합니다.
export function reloadOnChunkError(router: Router, assign?: (to: string) => void): () => void {
  // 지금 진행 중인 화면 이동. 이동이 겹칠 때 먼저 끝난(취소된) 이동이 나중 이동의 목적지를 지우지 않도록 이동마다 구분합니다.
  let pending: RouteLocationNormalized | null = null
  // 이동이 시작될 때 목적지를 기억합니다.
  const removeBefore = router.beforeEach((to) => {
    pending = to
  })
  // 이동이 끝나면 비웁니다.
  const removeAfter = router.afterEach((to, _from, failure) => {
    // 지금 화면으로 다시 가는 이동(중복)은 beforeEach를 건너뛰지만, 진행 중이던 이동을 버린 것이므로 함께 비웁니다.
    if (pending === to || isNavigationFailure(failure, NavigationFailureType.duplicated)) pending = null
  })
  // ① 화면 조각에 딸린 파일(CSS·공유 조각)을 미리 받다 실패한 경우(Vite가 내는 이벤트).
  // 진행 중인 화면 이동이 있을 때만 그 목적지로 새로 고침합니다. 화면 이동이 아닌 지연 로딩(3D 장면 등)은
  // 새로 고침하지 않고 각자의 대신 안내에 맡깁니다.
  const onPreloadError = (event: Event) => {
    if (pending && reloadOnce(pending.fullPath, Date.now(), assign)) event.preventDefault()
  }
  window.addEventListener('vite:preloadError', onPreloadError)
  // ② 화면 조각 자체를 받지 못한 경우(라우터가 알려 줌)
  const removeError = router.onError((error, to) => {
    // 사용자가 그새 다른 곳으로 간 이동(버려진 이동)이면 아무것도 하지 않습니다.
    if (pending !== to) return
    // 오류로 끝난 이동은 afterEach가 불리지 않으므로 여기서 비웁니다(조각 문제가 아닌 오류여도).
    pending = null
    if (isChunkLoadError(error)) reloadOnce(to.fullPath, Date.now(), assign)
  })
  // 앱에서는 끝까지 걸어 두지만, 테스트가 정리할 수 있도록 "모두 푸는 함수"를 돌려줍니다.
  return () => {
    removeBefore()
    removeAfter()
    removeError()
    window.removeEventListener('vite:preloadError', onPreloadError)
  }
}
