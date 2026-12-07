// 서비스 워커입니다. 브라우저가 페이지와 따로 돌리는 스크립트로, 이 사이트의 요청을 가로채 저장해 둔 응답을 대신 줄 수 있습니다.
// 하는 일: 한 번 방문하면 앱 화면(HTML·JS·CSS·화면 글자 글꼴·궤도 스냅샷)을 저장해 두고, 인터넷이 끊겨도 모든 화면이 뜨게 합니다.
// 등록은 src/app/offline(프로덕션 빌드에서만), 아래 BUILD 줄은 빌드가 끝날 때 scripts/build-sw.mjs가 바꿔 넣습니다.

// version: 배포한 파일들의 지문(파일이 하나라도 바뀌면 달라짐), urls: 설치할 때 미리 받아 둘 주소들
const BUILD = { version: 'dev', urls: [] }
// 저장소 이름. 버전이 바뀌면 새 저장소를 만들고 옛것은 지웁니다.
const PREFIX = 'btq-'
const CACHE = `${PREFIX}${BUILD.version}`

// 설치: 미리 받을 주소를 모두 저장합니다. 하나라도 실패하면 설치가 취소되어 옛 서비스 워커가 그대로 남습니다(반쯤 저장된 상태를 쓰지 않음).
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(BUILD.urls))
      // 새 버전을 기다리게 두지 않고 바로 넘겨받습니다. HTML은 늘 네트워크를 먼저 보고 JS·CSS는 이름에 지문이 있어, 옛 화면과 섞여도 어긋나지 않습니다.
      .then(() => self.skipWaiting()),
  )
})

// 활성화: 옛 버전의 저장소를 지우고, 지금 열려 있는 탭도 바로 맡습니다.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

// 저장소에서 찾을 때 응답의 Vary 머리글은 따지지 않습니다. 같은 출처의 파일만 저장하므로 주소가 같으면 같은 내용인데,
// 서버가 Vary: Origin을 붙이면(미리보기 서버 등) 미리 받아 둔 것과 페이지가 요청한 것이 다르다고 보아 찾지 못하기 때문입니다.
const ANY_VARY = { ignoreVary: true }

// 정상 응답만 저장합니다(오류 응답이나 다른 출처의 응답은 저장하지 않음). 응답은 한 번만 읽을 수 있어 복사본(clone)을 저장합니다.
async function store(key, response) {
  if (response.ok && response.type === 'basic') (await caches.open(CACHE)).put(key, response.clone())
  return response
}

// 화면 이동(HTML): 네트워크를 먼저 봅니다(늘 최신 배포를 받게). 끊겼으면 저장해 둔 그 화면을, 없으면 첫 화면의 HTML을 줍니다
// (어느 화면의 HTML이든 같은 앱을 불러오고, 주소에 맞는 화면은 앱의 라우터가 고릅니다).
async function page(request, url) {
  try {
    // 주소의 ?sat=… 같은 값마다 따로 쌓이지 않게 경로만으로 저장합니다.
    return await store(url.pathname, await fetch(request))
  } catch {
    const cache = await caches.open(CACHE)
    const withSlash = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`
    return (
      (await cache.match(url.pathname, ANY_VARY)) ??
      (await cache.match(withSlash, ANY_VARY)) ??
      (await cache.match('/', ANY_VARY)) ??
      Response.error()
    )
  }
}

// 이름에 지문이 있는 파일(/assets/*): 내용이 바뀌면 이름도 바뀌므로, 저장해 둔 것이 있으면 네트워크를 보지 않습니다.
async function cacheFirst(request) {
  return (await caches.match(request, ANY_VARY)) ?? store(request, await fetch(request))
}

// 그 밖의 파일(궤도 스냅샷, 아이콘 등): 네트워크를 먼저 보고(주간 갱신을 바로 받게), 끊겼으면 저장해 둔 것을 줍니다.
async function networkFirst(request) {
  try {
    return await store(request, await fetch(request))
  } catch {
    return (await caches.match(request, ANY_VARY)) ?? Response.error()
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  // 가로채지 않는 요청(브라우저가 평소대로 처리): 읽기가 아닌 요청, 다른 출처(NOAA 우주 기상 → 앱이 스냅샷으로 대신함), 컴포넌트 문서(/histoire/)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/histoire/')) return
  if (request.mode === 'navigate') event.respondWith(page(request, url))
  else if (url.pathname.startsWith('/assets/')) event.respondWith(cacheFirst(request))
  else event.respondWith(networkFirst(request))
})
