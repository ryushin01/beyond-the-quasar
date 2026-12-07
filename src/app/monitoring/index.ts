// web-vitals의 지표 타입만 가져옵니다(import type은 번들에 코드를 넣지 않음).
import type { Metric } from 'web-vitals'

// 늦게 불러올 Sentry 모듈의 타입
type SentryModule = typeof import('./sentry')

// Sentry 주소. 없으면 Sentry를 아예 쓰지 않습니다(타입은 shims.d.ts의 ImportMetaEnv).
const dsn = import.meta.env.VITE_SENTRY_DSN

// Sentry를 받기 전에 모아 둘 오류의 최대 개수. 같은 오류가 반복돼도 메모리를 계속 쓰지 않게 합니다.
const MAX_EARLY_ERRORS = 20

// [사생활 보호] 끄는 Sentry 기능: 방문 기록(세션), 이동·클릭 기록(브레드크럼), 콘솔 기록은 모으지 않습니다.
const OFF_INTEGRATIONS = new Set(['BrowserSession', 'Breadcrumbs', 'Console'])

// Sentry 모듈을 받아 오는 약속(Promise). 받지 못했으면 undefined로 끝납니다.
let sentry: Promise<SentryModule | undefined> | undefined

// 브라우저의 오류·성능 모니터링을 켭니다. 앱 진입점(main.ts)이 화면을 그리기 전에 부릅니다.
// [성능] 첫 화면을 무겁게 하지 않도록 Sentry와 web-vitals는 나중에 따로 받습니다.
// - VITE_SENTRY_DSN이 있으면: 처리하지 못한 오류와 "나쁜(poor)" Web Vitals를 Sentry로 보냅니다.
// - 없으면: Sentry를 번들에 넣지 않고, 개발 모드에서만 Web Vitals를 콘솔에 찍습니다.
export function initMonitoring() {
  // 브라우저가 아닌 환경(테스트·Node)에서는 아무것도 하지 않습니다.
  if (typeof window === 'undefined') return

  if (dsn) {
    // Sentry를 받는 동안 난 오류(첫 화면 그리기 등)를 모아 두었다가, 준비되면 보냅니다.
    const early: { error: unknown; type: string }[] = []
    const keep = (error: unknown, type: string) => {
      if (early.length < MAX_EARLY_ERRORS) early.push({ error, type })
    }
    // 처리되지 않은 오류와, 처리되지 않은 Promise 거부를 듣습니다.
    const onError = (event: ErrorEvent) => keep(event.error ?? event.message, 'onerror')
    const onRejection = (event: PromiseRejectionEvent) => keep(event.reason, 'onunhandledrejection')
    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onRejection)
    // Sentry가 준비되면(또는 받지 못하면) 모으기를 그만둡니다. 그 뒤로는 Sentry가 직접 듣습니다.
    const stopBuffering = () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
    }

    sentry = afterFirstPaint()
      // 첫 화면이 그려지고 한가해진 뒤에 Sentry 코드를 내려받습니다(동적 import).
      .then(() => import('./sentry'))
      .then((Sentry) => {
        Sentry.init({
          dsn,
          // 개발·운영 구분
          environment: import.meta.env.MODE,
          release: import.meta.env.VITE_RELEASE,
          // [사생활 보호] 오류 내용만 남깁니다. 사용자 정보·쿠키·헤더·본문·쿼리 문자열·변수 값은 모으지 않습니다.
          dataCollection: {
            userInfo: false,
            cookies: false,
            httpHeaders: false,
            httpBodies: [],
            urlQueryParams: false,
            stackFrameVariables: false,
          },
          // 기본 기능 가운데 꺼 둘 것을 뺍니다.
          integrations: (defaults) => defaults.filter(({ name }) => !OFF_INTEGRATIONS.has(name)),
          // 보내기 직전에 오류 내용이 아닌 것을 지웁니다.
          beforeSend(event) {
            if (event.extra) {
              // 감싼 콜백이 던진 오류에는 그 콜백의 인수(입력 이벤트 등)가 붙습니다.
              delete event.extra.arguments
              // Error가 아닌 일반 객체로 거부된 Promise는 그 필드 값(이메일·토큰 등)이 여기에 담깁니다.
              delete event.extra.__serialized__
            }
            // 주소의 # 뒤(로그인 토큰 등이 올 수 있음)는 보내지 않습니다.
            if (event.request?.url) event.request.url = event.request.url.split('#')[0]
            return event
          },
        })
        stopBuffering()
        // 모아 둔 오류를 보냅니다. splice(0)은 배열을 비우면서 내용을 꺼냅니다.
        for (const { error, type } of early.splice(0)) captureUnhandled(Sentry, error, type)
        return Sentry
      })
      // Sentry를 받지 못해도 앱은 그대로 돕니다.
      .catch(() => {
        stopBuffering()
        return undefined
      })
  }

  // 보낼 곳도 찍을 곳도 없으면(DSN 없는 배포) 성능 지표 관찰기를 달지 않습니다.
  if (!dsn && !import.meta.env.DEV) return

  // Web Vitals: 사용자가 느끼는 성능 지표(CLS 화면 밀림, INP 반응 속도, LCP 큰 내용이 보이는 시점, FCP 첫 내용, TTFB 첫 응답)
  void import('web-vitals')
    .then(({ onCLS, onINP, onLCP, onFCP, onTTFB }) => {
      for (const subscribe of [onCLS, onINP, onLCP, onFCP, onTTFB]) subscribe(reportMetric)
    })
    // 지표를 받지 못해도 앱은 그대로 돕니다.
    .catch(() => undefined)
}

// 성능 지표 하나를 보고합니다.
export function reportMetric(metric: Metric) {
  // 개발 중에는 콘솔에 찍습니다.
  if (import.meta.env.DEV) {
    console.debug(`[web-vitals] ${metric.name} ${metric.value.toFixed(1)} (${metric.rating})`)
  }
  // Sentry가 없거나, 지표가 "나쁨"이 아니면 보내지 않습니다.
  if (!sentry || metric.rating !== 'poor') return
  // CLS·INP는 다른 화면으로 옮긴 뒤에 알려질 수 있어, 지금 주소가 아니라 "지표가 속한" 주소를 씁니다.
  const path = metric.navigationURL ? new URL(metric.navigationURL, location.origin).pathname : location.pathname
  void sentry.then((Sentry) =>
    Sentry?.captureMessage(`Web Vitals 나쁨: ${metric.name}`, {
      level: 'warning',
      tags: { metric: metric.name, rating: metric.rating, path },
      extra: { value: metric.value, id: metric.id, navigationType: metric.navigationType },
    }),
  )
}

// Vue의 오류 처리기(main.ts)가 잡은 오류를 보냅니다.
export function reportError(error: unknown) {
  if (!sentry) return
  void sentry.then((Sentry) => Sentry?.captureException(error))
}

// 미리 모아 둔 오류를 "처리되지 않은 오류"로 표시해 보냅니다.
// captureException은 기본으로 "처리된 오류(handled: true)"라고 붙이므로, 보내기 직전에 표시를 바꿉니다.
function captureUnhandled(Sentry: SentryModule, error: unknown, type: string) {
  // withScope: 이 안에서 바꾼 설정은 이번 전송에만 적용됩니다.
  Sentry.withScope((scope) => {
    scope.addEventProcessor((event) => {
      for (const value of event.exception?.values ?? []) value.mechanism = { type, handled: false }
      return event
    })
    Sentry.captureException(error)
  })
}

// "페이지를 다 받은 뒤(load) 브라우저가 한가할 때" 끝나는 약속을 돌려줍니다.
// 첫 화면을 그리는 동안 Sentry를 받느라 통신 대역폭을 나눠 쓰지 않게 하려는 것입니다.
function afterFirstPaint(): Promise<void> {
  return new Promise((resolve) => {
    // 한가할 때 resolve. requestIdleCallback이 없는 브라우저(Safari 등)는 바로 다음 차례에 풉니다.
    // 그 사이에 난 오류는 위의 버퍼가 모읍니다.
    const idle = () =>
      'requestIdleCallback' in window ? window.requestIdleCallback(() => resolve(), { timeout: 3000 }) : setTimeout(resolve, 0)
    if (document.readyState === 'complete') idle()
    else {
      // 끝나지 않는 요청(스트림, 멈춘 이미지 등)이 load를 붙잡아도 10초가 지나면 받기 시작합니다.
      const deadline = setTimeout(resolve, 10_000)
      // load가 먼저 오면 그 기한을 거두고 한가할 때를 기다립니다.
      const onLoad = () => {
        clearTimeout(deadline)
        idle()
      }
      window.addEventListener('load', onLoad, { once: true })
    }
  })
}
