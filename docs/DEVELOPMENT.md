# 개발 가이드

기능별 구현 설명과 주의점을 모은 문서입니다. 설치와 명령은 [README의 시작하기](../README.md#시작하기), 규칙 요약은 [AGENTS.md](../AGENTS.md), 환경·되돌리기는 [배포 문서](DEPLOYMENT.md), 외부 자료는 [외부 연동](INTEGRATION.md)에 있습니다.

## 궤도 데이터

앱은 `public/data/tle-snapshot.json`만 읽고 궤도 때문에 실행 중에 외부로 요청하지 않습니다. CelesTrak 이용 규칙(같은 데이터 반복 요청 제한)을 지키고, 백엔드 없이 배포할 수 있게 하려는 선택입니다.

- 갱신: 매주 월요일 `.github/workflows/refresh-tle.yml`이 자동으로 받아 스냅샷 전용 브랜치 `data/snapshots`에 올리고 배포가 그 자료로 빌드합니다(1.13.1, `main`의 파일은 손으로 갱신할 때만 바뀜. Actions에서 수동 실행도 가능). 로컬에서는 `bun run data:tle`. `scripts/fetch-tle.mjs`의 `FAMILIES`가 받을 위성과 분류를 정합니다.
- TLE는 시간이 지나면 오차가 커집니다. 원격 측정의 **TLE 기원**이 오래되면 다시 받습니다. 받을 때 기원이 45일 넘은 항목은 제외합니다.
- 분류(`category`)와 임무(`mission`)는 위성 계열을 기준으로 직접 붙인 값이고, 운영 주체·발사일·원지점 등은 SATCAT 값입니다.
- 정찰 임무는 "공개 자료 기준"으로 표시하고 비공개 위성의 궤도 추정치는 쓰지 않습니다. 통과 예측과 근접 거리는 참고 값이라 충돌 판단이나 실제 운용에 쓸 수 없습니다.

## 관측 도구

- 맨눈 통과(`entities/satellite`의 `isVisiblePass`): 통과에서 가장 높이 뜬 순간에 관측지의 해 고도가 -6°보다 낮고(시민 박명 뒤) 위성이 지구 그림자 밖이면 보일 수 있는 통과로 봅니다. 그림자는 원기둥으로 근사하고(반그림자 무시), 해 방향은 Astronomy Engine으로 구합니다. 이 조건은 '보일 수 있는' 통과를 가립니다.
- 통과의 밝기(`passBrightness`, 1.11.0): 보일 수 있는 통과가 가장 높이 뜬 순간의 겉보기 등급을 어림해, 6등급(`NAKED_EYE_LIMIT`)보다 밝으면 '맨눈', 어두우면 '쌍안경'으로 표시합니다.
  - 기준 등급(1,000 km·위상각 90°, `standardMagnitude`): 알려진 값(ISS -1.8, 허블 2.2, 톈궁 0) → 레이더 단면적 어림(반사율 0.175의 확산 구) → 분류별 대푯값 순서로 정합니다. 대푯값에서 나온 등급은 정수로만 보여 줍니다.
  - 겉보기 등급(`apparentMagnitude`·`viewGeometry`): 거리와 해-위성-관측자 위상각으로 구합니다. 크기·표면·자세에 따라 크게 달라지는 어림값이고 태양 전지판의 반짝임은 반영하지 않습니다.
- 일정 내보내기(`features/export-passes`): 통과 예측과 관심 위성 일정을 iCalendar(`.ics`, RFC 5545)로 만듭니다. UID를 위성·시작 시각으로 정해 다시 받아도 달력에 겹쳐 넣지 않습니다. 관측 일지는 CSV(엑셀용 BOM)로 내보냅니다. 파일은 브라우저에서 만들어 서버로 보내지 않습니다(`shared/lib`의 `toIcs`·`toCsv`·`downloadText`).
- 화각 시뮬레이터(`widgets/fov-simulator`, 계산은 `entities/sky`의 `fieldOfView`·`framing`): 망원경 초점거리와 카메라 센서 크기로 화각을 구해(한 변의 화각 = 2·atan(센서 / (2·초점거리))), 관측 화면에서 고른 대상이 얼마만 하게 담기는지 SVG 도식으로 보여 줍니다.
  - 판정: 가로·세로 가운데 더 꽉 차는 쪽이 10% 미만이면 '작게', 80%를 넘으면 '꽉 참', 100%를 넘으면 '넘침'.
  - 한계: 대상의 겉보기 크기(`TARGETS`의 `sizeArcmin`)는 대략의 값이고 하늘에서의 방향(위치각)은 반영하지 않습니다.
  - 사진을 쓰지 않아 오프라인에서도 동작하고, 장비 설정은 이 브라우저에만 저장합니다(`btq:fov`).
- 내 위치(`entities/observer`의 `setHere`): 관측지 선택에서 '현재 위치'를 고르면 그때 브라우저 위치를 묻습니다. 정밀 측위를 쓰지 않고 좌표를 소수 둘째 자리(약 1 km)로 줄여 이 브라우저에만 저장합니다. 거부하거나 받지 못하면 이전 관측지를 그대로 씁니다. `Permissions-Policy`는 위치를 이 사이트에만 허용합니다.

## 우주 위협 자료

관측 화면의 '우주 위협' 패널(`widgets/space-hazards`)은 두 자료를 씁니다. 둘 다 패널이 화면에 들어온 뒤에만 받습니다.

- 우주 기상(`entities/space-weather`): NOAA SWPC 공개 JSON(`noaa-scales.json`, `noaa-planetary-k-index.json`)을 브라우저에서 바로 받습니다(CORS 허용, CSP `connect-src`에 등록). 10분 동안은 다시 받지 않고, 보는 동안 15분마다 갱신합니다.
  - 받지 못하면(오프라인·차단·8초 시간 초과·형식 오류) 스냅샷 `public/data/space-weather-snapshot.json`을 보여 주고 패널 위에 `role="status"`로 "오프라인 데이터로 표시 중 · NOAA 스냅샷 날짜"를 알립니다. 15분 뒤 NOAA에 닿으면 실시간 값으로 바뀝니다.
  - 스냅샷은 `bun run data:space-weather`로 받고 주간 워크플로가 함께 갱신합니다(실패하면 기존 스냅샷 유지).
  - 실시간과 스냅샷을 모두 받지 못하거나 형식이 바뀌어 `parseScales`·`parseKp`가 예외를 던지면 그 영역에만 안내와 '다시 시도'를 보입니다. Kp 응답은 객체 배열(현재)과 머리 행이 있는 배열의 배열(이전 형식)을 모두 읽습니다.
- 근지구 소행성 접근(`entities/asteroid`): NASA/JPL SBDB Close Approach Data API는 브라우저에서 부를 수 없어(CORS 없음) `bun run data:neo`가 `public/data/neo-snapshot.json`으로 받습니다(주간 워크플로가 TLE와 함께, 실패해도 궤도 갱신은 막지 않음). 앞으로 60일 안에 0.05 AU 안으로 오는 접근을 받고, 화면은 지금 이후의 접근만 날짜순으로 보입니다. 스냅샷의 접근이 모두 지났으면(주간 갱신이 오래 멈춘 경우) 표를 비우지 않고 가장 최근 접근을 "지난 접근"이라고 알리며 보여 줍니다. 거리는 달 거리(LD) 배수(달보다 가까우면 앰버), 크기는 절대 등급과 반사율 0.05~0.25로 어림한 범위입니다.
- 경보 서비스가 아니며 공개 자료를 그대로 보여 줍니다.

## 커밋 은하수

`/galaxy` 화면은 공개 저장소들의 커밋·가지 기록을 3D 은하로 그립니다. 머리글 메뉴 06이고(1.8.0), 홈의 시스템 목록, 검색 팔레트, 바닥글에서도 들어옵니다. 메뉴가 여섯 개가 되어 머리글은 1200px보다 좁으면 접이식 메뉴로 바뀝니다(그 전에는 860px).

- 자료: `bun run data:commits`(`scripts/fetch-commits.mjs`)가 GitHub REST API에서 `ryushin01`의 공개 저장소(포크·보관 제외, 목록은 끝 쪽까지 받음)마다 최근 300개 커밋을 받아 `public/data/commits-snapshot.json`으로 저장합니다.
  - 앱은 실행 중에 GitHub를 부르지 않습니다(오프라인 동작, 방문자에게 토큰·API 한도가 필요 없음, CSP에 주소를 더하지 않음).
  - `GH_TOKEN`·`GITHUB_TOKEN`이 있으면 요청 머리글에만 쓰고 파일에는 남기지 않습니다. 요청이 하나라도 실패하면 기존 스냅샷을 둡니다.
  - 주간 워크플로(`refresh-tle.yml`)가 궤도와 함께 받고(1.7.1), 실패해도 궤도 갱신을 막지 않되 이슈로 알립니다(1.13.3). 커밋이 늘 쌓이므로 주간 갱신 커밋은 거의 매주 생깁니다.
- 가지 구조: 최신 커밋에서 **첫 번째 부모**만 따라간 사슬이 본선이고, 병합 커밋의 두 번째 부모에서 첫 번째 부모를 따라가며 본선에 닿기 전까지가 가지입니다. 가지 이름은 병합 커밋 제목(`Merge pull request #N from 소유자/가지`)에서 읽습니다. squash 병합만 쓰는 저장소는 본선 하나로 나옵니다.
- 스냅샷 모양: 커밋 한 줄은 `[시각(초), 종류 번호, 줄 번호(0 본선·1부터 가지), 병합 여부, 제목]`, 가지 한 줄은 `[이름, 병합 커밋의 순서]`입니다. 종류 번호는 `COMMIT_KINDS`의 순서라 스크립트와 `entities/commit`의 목록이 같아야 합니다(`scripts/commits.test.mjs`가 확인). 앱은 줄마다 모양을 검사해 깨진 줄만 버립니다(`parseSystems`).
- 자리 계산(`entities/commit`의 `layout.ts`, 순수 함수): 저장소는 만든 순서대로 나선팔 두 개에 번갈아 놓고(`galaxyPosition`), 본선 커밋은 별 둘레의 나선에(오래된 것이 안쪽), 가지 커밋은 갈라진 곳에서 합쳐진 곳까지 위·아래로 번갈아 솟는 호에 놓습니다(`layoutSystem`). `Math.random`을 쓰지 않아 같은 스냅샷이면 늘 같은 모양입니다.
- 그리기(`widgets/commit-galaxy/lib/scene.ts`): three.js `Points` + 셰이더로 커밋·별·먼지 별을 그리고(거리에 따라 작아지되 최소 크기 유지, 빛을 더하는 혼합), 본선·가지는 `LineSegments`입니다. 색은 기능(강조색)·수정(경고색)·병합(글자색)·그 밖(흐린 색) 네 묶음이고 범례에 글자로도 적습니다. 장면 파일은 화면을 열 때만 받습니다. 움직임이 없으면 그리지 않고, 모션을 끄면 자동 회전과 다가가는 움직임을 생략합니다. WebGL이 없으면 목록과 상세만으로 같은 내용을 봅니다.
- 시각 회귀는 `e2e/visual/fixtures/commits-snapshot.json`(저장소 5개의 고정 사본)을 씁니다.

## Vite 버전

Histoire 1.0 beta가 Vite 7만 지원해 `vite`를 7.3으로 고정하고 `overrides`로 하나로 맞췄습니다.

- Dependabot은 `devDependencies`만 올리고 `overrides`는 그대로 두므로, Vite를 올릴 때는 `overrides`도 같은 버전으로 맞춥니다. 어긋나면 `scripts/vite-pin.test.mjs`가 실패합니다.
- 같은 이유로 `@quasar/vite-plugin`은 1.x, Cypress는 15를 씁니다(Cypress 16의 컴포넌트 테스트는 Vite 8만 지원). `vitest` 5는 Vite 7을 지원해 올렸습니다.
- Histoire의 Vite 8 지원은 저장소 main에만 있고 아직 배포 전이라(2026-11 기준), 배포되면 Vite 8·`@quasar/vite-plugin` 2·Cypress 16을 함께 올립니다.

## 궤도 계산 워커와 satellite.js

관제 화면의 통과 예측·통과 일정·근접 위성 계산은 웹 워커(`entities/satellite/lib/orbit.worker.ts`)가 합니다. 화면 쪽은 `useOrbitJob(일감, 계산 함수, 처음 값)`으로 computed처럼 쓰고, 일감에는 복사할 수 있는 값만 담습니다(`toTle`·`toSite`로 반응형 객체에서 값만 뽑음). Worker가 없거나 실패하면 같은 계산 함수(`lib/jobs.ts`)를 메인 스레드에서 돌립니다. `jobs.ts`는 워커 조각에 통째로 들어가므로 `astronomy-engine`을 가져오지 않습니다. `vite.config.ts`의 `worker.plugins`에도 아래 플러그인을 넣어 둡니다.

`satellite.js` 7은 하나뿐인 진입점에서 WASM 대량 계산 모듈(pthreads 워커·최상위 await)까지 내보내, 그대로 두면 Vite가 워커를 iife로 묶다가 빌드가 실패합니다. 앱은 `propagate` 같은 JS 계산만 쓰므로 `vite.config.ts`의 `satelliteJsWithoutWasm` 플러그인이 그 모듈을 빈 모듈로 바꾸고, 개발 서버의 의존성 미리 묶기(`optimizeDeps`)에서도 뺍니다. 대량 계산이 필요해지면 플러그인을 빼고 `worker.format`을 `'es'`로 바꿉니다.

## 3D 궤도

카탈로그의 3D 보기(`widgets/orbit-globe`)는 three.js로 그립니다.

- 좌표: 관성 좌표(ECI)를 지구 반지름 1로 나눠 씁니다. three.js에 맞춰 북극을 y축으로 둡니다(`entities/satellite`의 `orbitPath`, `scenePosition`). 관성 좌표라 궤도가 닫힌 고리가 되고, 지구본은 그리니치 항성시만큼 돌려 둡니다.
- 크기: `three`에서 쓰는 클래스만 가져오고, 컴포넌트가 장면 파일(`lib/scene.ts`)을 늦게 불러와 3D 보기를 열 때만 내려받습니다(gzip 약 136kB).
- 모션: 동작 줄이기나 모션 정지 중에는 자동 회전과 위성 위치 갱신을 멈춥니다. 화면 밖으로 스크롤해도 멈춥니다.
- 그리기: 필요할 때만 그립니다. 자동 회전 중에는 매 프레임, 끌고 놓은 뒤의 감속은 `controls.update()`가 참인 동안 이어 그리고, 그 밖에는 조작(`change`)이나 장면 값 변경(위치·색·크기) 때 한 장만 그립니다. 4배 느린 CPU에서 화면 밖 메인 스레드 사용률이 110%에서 5%로, 모션을 끈 화면 안에서는 105%에서 1.5%로 줄었습니다.
- 정리: 보기를 닫으면 `renderer.dispose()` 뒤에 `forceContextLoss()`로 WebGL 맥락을 바로 돌려줍니다. dispose만으로는 브라우저가 GC 때까지 맥락을 쥐고 있어, 여닫기를 반복하면 맥락 수 한도(보통 16개)에 걸립니다.
- 테스트: jsdom에는 WebGL이 없어 단위 테스트는 글 요약과 대체 안내를 확인하고, 실제 그리기는 E2E(Chromium)에서 확인합니다.

## 별자리와 이벤트

- 홈 별자리(`pages/home`): 별자리선과 밝은 별은 공개 좌표를 근사식(`sky-view.ts`)으로 30초마다 다시 계산하고, 달과 행성은 Astronomy Engine을 씁니다. 어두운 배경 별은 장식이며 화면의 설명 패널에도 그렇게 적습니다.
- 구조: 홈 별자리는 하늘 배치(`lib/sky-scene.ts`), 캔버스 그리기(`lib/sky-paint.ts`), 끌어서 방위 돌리기(`lib/heading-drag.ts`), 화면 글자(`SkyOverlay.vue`)로, 지상 궤적 지도(`widgets/ground-track-map`)는 투영·회전(`lib/projection.ts`), 그리기(`lib/paint.ts`), 궤적(`lib/track.ts`), 확대(`lib/zoom.ts`), 도구·범례 컴포넌트로 나눴습니다. 이벤트 화면은 장마다 컴포넌트(`SignalChapter` 등)를 두고, 장의 배치(`.chapter*`)와 여러 장이 함께 쓰는 글자·링크 모양은 `EventPage.vue`에 남겼습니다(자식의 바깥 요소에도 부모의 범위 지정 스타일이 적용됨).
- 이벤트 일정(`entities/sky`의 `upcomingSkyEvents`): 실제 행사가 아니라 계산된 천문 현상입니다.
- 일식·월식(`entities/sky`의 `eclipseWindow`, `eyepieceScene`): 일식은 관측지 기준(`SearchLocalSolarEclipse`), 월식은 반영식 시작~끝입니다. 망원경 시야는 작은 각도라 평면으로 근사하고, 지구 그림자는 지구 중심 벡터(`GeoVector`)로 구해 대기 효과로 2% 키웁니다. `Observer(0, 0, 0)`은 지구 중심이 아니라 적도 위 지점이므로 쓰지 않습니다.
- 위성 카탈로그 디자인(1.5.0): 레퍼런스 EnduroSat Space Service의 검은 바탕·큰 대문자 제목·파란 선 도식·회색 보조 글자·아래 단계 막대를 따릅니다.
  - 색은 레퍼런스대로 파랑 `#00a1ff`, 회색 `#68717d`·`#a7b2bf`, 군사는 주황 `#fc6a18`이고 카탈로그 화면에만 씁니다(다른 화면은 코발트 그대로).
  - 위성 사진·3D 모델 대신 `entities/satellite`의 임무 선 도식(`SatelliteGlyph`)을 씁니다. 필터 패널의 타일 모양은 `variant="tiles"`일 때만 쓰고 관제 화면은 칩 모양 그대로입니다.
- 우주에서 지구를 보다(`pages/earth/lib/shader.ts`): 레퍼런스 Hubtown의 여섯 장면 구성을 따르되, 3D 모델·사진 대신 잡음(fbm)과 거리 함수로 여섯 장면(수면 위의 지구, 협곡의 강, 궤도 빛줄기, 떠 있는 위성 상자, 갈라지는 빛길, 도시 불빛)을 계산해 그립니다. 레퍼런스의 이미지·글꼴 파일·코드는 쓰지 않았습니다.
  - 장면 전환: 화면을 0.045 크기 칸으로 나눠 칸마다 다른 시각에 새 장면으로 넘기고(1.4초, 블록 글리치), 새 장면은 조금 당겨진 데서 물러납니다.
  - 크기: 레퍼런스처럼 화면 폭 1920px(좁은 화면 414px) 기준 비례 단위 `--u`로 맞춥니다.
  - 스크롤: 막지 않고, 멈추면 가까운 장으로 맞춰 섭니다(모션을 멈추면 맞춤도 끔).
  - 대체 화면: GPU 가속이 없거나 소프트웨어 렌더러(SwiftShader·llvmpipe)이면 정적 대체 화면을 씁니다(GPU 없는 CI의 Lighthouse에서 셰이더가 화면을 멈추게 했음). 그래서 장면을 바꾸면 README 사진은 GPU로 `GL=metal ONLY=earth-orbit,earth-legacy,mobile-earth bun run screenshots`처럼 다시 찍습니다.
- 블랙홀(`pages/event/lib/shader.ts`): 슈바르츠실트 반지름을 1로 둔 광선 적분 근사입니다. 참고 사이트의 이미지나 코드는 쓰지 않았습니다.
  - 색: 원반의 색과 무늬는 연출로, 영화 Interstellar의 가르강튀아 색감(식은 바깥의 어두운 호박색 → 금빛 → 안쪽의 크림빛 백색)을 따르고, 다가오는 쪽이 밝아지는 빛몰이도 영화처럼 약하게만 둡니다(1.1.0, 그 전에는 보라·흰빛). 입구 장면의 푸른 고리는 그대로입니다.
  - 원반 그림을 바꾸면 README 사진을 `ONLY=event-horizon,mobile-event bun run screenshots`로 다시 찍습니다.
  - 성능: 프레임이 밀리면 내부 해상도를 낮춥니다. 셰이더 컴파일이 첫 글자 표시를 늦추지 않게 한가할 때(`requestIdleCallback`) 켜고, GPU 가속이 없는 기기(`failIfMajorPerformanceCaveat`)에서는 정적 대체 화면을 씁니다. Cypress는 CI에 GPU가 없어 `allowSoftware`로 컴파일만 확인합니다.

## Histoire 배포와 바로가기

`bun run build:site`가 `HISTOIRE_BASE=/histoire/`로 Histoire를 빌드해 `dist/histoire`에 합칩니다. 배포 워크플로가 이 명령을 쓰고, `histoire/`는 정적 파일로 그대로 나갑니다(`public/_headers`가 이 경로에서는 앱용 CSP를 뗍니다). 바로가기 주소(`HISTOIRE_URL`)는 개발 중 `http://localhost:6006/`(`bun run story:dev` 필요), 배포본에서 `/histoire/index.html`이고 `VITE_HISTOIRE_URL`로 바꿀 수 있습니다.

## 모션 규칙

- 모든 GSAP 코드는 `gsap.context` 안에 두고 `onBeforeUnmount`에서 되돌립니다. 모션 설정이 바뀔 때 다시 만드는 연출은 `useGsapContext(root, setup, { watch, before, refresh })`를 씁니다(화면에 붙은 뒤 만들고, 바뀌면 되돌린 뒤 다시 만들고, 사라질 때 되돌림).
  - 화면을 붙잡는(pin) 구역은 `refresh: true`로 만든 뒤 위치를 다시 계산합니다. 들어올 때 한 번만 도는 연출(카탈로그·관측 제목)과 홈 첫 화면은 따로 둡니다.
  - E2E `스크롤 연출(모션 켬)`이 스크롤 전에는 숨어 있고 지나가면 드러나는지 확인합니다. 이 묶음은 WebGL을 막고 대체 화면으로 돌립니다(GPU가 있는 로컬에서 여러 창이 셰이더를 동시에 그리면 메인 스레드가 막혀 시간이 초과됨).
- `useMotionPreference().enabled`가 거짓이면 연출을 만들지 않습니다. 기본 CSS는 **연출 없이도 완성된 화면**이어야 합니다. 시작 상태를 CSS로 숨기지 않습니다.
- OS의 동작 줄이기와 헤더의 모션 정지 버튼을 함께 반영합니다(KWCAG 6.2.2). 셰이더, CSS 애니메이션, Lenis, 프리로더가 모두 멈춥니다.
- 글자를 쪼개는 연출은 원문을 `sr-only`로 두고 조각에 `aria-hidden`을 답니다.
- 이징은 `shared/motion`의 `EASE`, CSS는 `--ease-out`으로 통일합니다.
- 웹 글꼴은 첫 화면을 그린 뒤 받으므로 글꼴이 바뀌면 구역 높이가 달라집니다. `App.vue`의 `useRefreshOnFontsLoaded`가 글꼴 묶음을 다 받을 때마다(`document.fonts`의 `loadingdone`) ScrollTrigger 위치를 다시 계산해, 고정 구간과 등장 시점이 낡지 않게 합니다.
- 캔버스를 매 프레임 그리는 곳(퀘이사 배경, 이벤트 무대, 홈 별자리)은 `useVisibleFrameLoop`를 씁니다. 화면에 보이고 탭이 열려 있고 모션이 허용될 때만 `requestAnimationFrame`을 돌리고, 아니면 정지 화면 한 장을 그립니다. 컴포넌트가 사라지면 함께 정리합니다.
- WebGL을 직접 쓰는 곳(퀘이사 배경, 이벤트 무대, 「우주에서 지구를 보다」 무대)은 `webglcontextlost`에서 기본 동작을 막고 그리기를 멈췄다가, `webglcontextrestored`에서 셰이더를 다시 준비합니다. 이벤트·지구 무대는 이 처리와 해상도 조절·정리를 `shared/motion`의 `useShaderStage`가 함께 맡습니다(1.5.7). 휴대폰에서 탭을 오래 숨기거나 GPU가 초기화되면 맥락을 잃는데, 이 처리가 없으면 검은 화면으로 남습니다(Cypress `EventStage.cy.ts`가 확인).

## 코드 주석

소스에는 처음 보는 사람도 따라 읽을 수 있게 줄별 설명 주석을 둡니다(1.5.7). 주석이 결과물에 영향을 주지 않도록 아래를 지킵니다.

- 기준(2026-12-08): 새 줄별 주석은 의미 있는 줄(왜·규칙·주의점·낯선 문법)에만 답니다. 단순 대입·단순 import·이름만 봐도 아는 줄에는 달지 않습니다. 데이터·생성 파일(시드, JSON, 스냅샷 같은 자동 생성물)은 파일 맨 위 설명만 둡니다. 이미 있는 주석은 그대로 두고, 새로 쓰거나 고치는 코드에만 적용합니다.

- 템플릿의 HTML 주석은 **루트 요소 안쪽**에 둡니다. 루트 요소 앞에 두면 개발·테스트 모드에서 루트가 여러 개인 것으로 다뤄져 `wrapper.element`나 속성 물려받기가 달라집니다(프로덕션 빌드는 주석을 지움).
- 셰이더(GLSL)는 백틱 문자열이라 그 안의 주석이 번들에 그대로 실리고 글꼴 스크립트도 화면 글자로 셉니다. 설명은 문자열 밖의 TypeScript 주석으로 씁니다.
- `App.vue`는 `./providers/router`를 `@/shared/motion`보다 먼저 가져옵니다. 라우터가 `history.scrollRestoration`을 `'manual'`로 바꾼 뒤에 ScrollTrigger가 준비돼야 뒤로 가기 스크롤 복원이 동작합니다(순서가 바뀌면 E2E "뒤로 가면 이전 스크롤 위치로 돌아온다"가 실패).
- 테스트 파일은 맨 위 머리말에 무엇을 왜 확인하는지 적고, 스토리 파일은 무엇을 보여 주는지 적습니다.

## 접근성 점검

**2026-11-10부터 이 프로젝트는 접근성을 기준에서 뺍니다.** 참고 디자인과 부딪히는 접근성 보정(명도 대비용 어둠 막·글자 그림자, 끌기 대신 쓰는 버튼 등)은 하지 않습니다. 기존 axe 검사는 남기고, 디자인과 충돌하는 규칙만 끕니다.

- 2026-11-20(1.2.0): 강조색을 코발트 `#1a3fe0` 한 가지로 맞추면서 검은 바탕의 코발트 글자(대비 약 2.8:1)가 색 대비 규칙과 부딪혀 axe의 `color-contrast`를 껐습니다(`e2e/accessibility.spec.ts`의 `axe()`). Lighthouse 데스크톱도 같은 항목을 건너뜁니다(`lighthouserc.json`의 `skipAudits`, 나머지 접근성 점수 기준은 그대로).
- 아래 표는 그 전에 구현한 내용입니다.

axe는 E2E에서 전 페이지, 밝은·어두운 화면, 데스크톱·모바일로 돌립니다. axe로 잡히지 않아 직접 지키는 항목은 다음과 같습니다.

| 항목               | 구현                                                                                                            |
| ------------------ | --------------------------------------------------------------------------------------------------------------- |
| 5.1.1 대체 텍스트  | 지도(`canvas`)·하늘 지도·차트·3D 궤도에 현재 값을 담은 글 요약                                                  |
| 5.4.1 색 무관 인식 | 군사 위성은 마름모, 상태는 글자로도 표시. 홈 지구본도 같은 기호와 글자 범례 사용                                |
| 6.1.1 키보드       | 지도·하늘 지도·궤도 분포도의 위성과 대상은 목록·플레이트 버튼으로 같은 조작 제공, 검색 팔레트는 콤보박스 패턴   |
| 6.1.2 초점         | 화면 전환 후 `main`으로 초점 이동. 홈 진행 바는 숨어 있어도 초점을 받으면 나타나고, 이동한 구역으로 초점을 옮김 |
| 6.2.2 정지         | 헤더의 모션 정지, 임무 시계 정지. 동작 줄이기 중에는 Histoire 전환 연출 없이 바로 이동                          |
| 6.3.1 깜빡임       | Histoire 전환의 밝아지는 빛은 한 번만 나오고 반복되지 않음                                                      |
| 6.4.1 건너뛰기     | 본문 바로가기                                                                                                   |
| 6.1.4 문자 단축키  | 검색 팔레트는 수정 키(`Ctrl/⌘ K`)가 있어야 열림                                                                 |
| 6.5.1 단일 포인터  | 지도 확대·축소 버튼, 3D 궤도의 돌리기·확대 버튼, 지구본은 추적 위성을 자동으로 따라감                           |
| 7.1.1 기본 언어    | 언어 전환 시 `html[lang]` 갱신                                                                                  |
| 7.3.1 오류 정정    | 안전 모드 명령은 확인 대화상자, 일지는 입력 오류 안내                                                           |

이 앱에는 공식 KWCAG 심사를 거친 결과가 없습니다. 인증이 필요하면 공식 문서 기준으로 다시 점검합니다.

## 저장 값

`localStorage`의 값은 `shared/lib`의 `readStorage(key, fallback, isValid)`로 읽고 형식을 검사합니다. 값이 없거나, JSON이 아니거나, 형식이 다르면(손상, 이전 버전의 형식) 기본값을 씁니다. 목록(명령 기록·관측 일지·관심 위성)은 `readStorageList(key, isItem)`로 읽어 형식이 맞는 항목만 남깁니다. 저장 형식을 바꾸면 검사 함수(`isCommandResult`, `isObservationEntry` 등)도 함께 바꿉니다.

## 보안 헤더

`public/_headers`(Cloudflare Pages)가 앱 화면(Histoire 문서 제외)에 CSP와 `Permissions-Policy`를 붙입니다. 헤더별 값은 [보안 정책](../SECURITY.md#보안-헤더와-csp)에 있습니다. E2E `security.spec.ts`가 `public/_headers`의 CSP를 로컬 응답에 그대로 입혀 화면과 주요 조작에서 위반이 없는지 확인하므로, 외부 주소를 더하면 CSP에도 넣습니다.

## 주소 상태

`?sat=NORAD`(관제의 추적 위성, 카탈로그의 상세), `?category=&mission=&orbit=&owner=&q=&dualUse=1`(카탈로그 필터), `?view=orbit`(궤도 분포도), `?view=globe`(3D 궤도), `?at=ISO 시각`(관측 화면의 기준 시각, 이벤트 일정에서 연결), `?event=solarEclipse|lunarEclipse`(일식·월식 패널과 절정 기준 시각 이동)를 씁니다. 주소 값은 허용 목록으로 걸러 받고, `router.replace`로 써서 뒤로 가기 기록을 늘리지 않습니다. 관심 위성은 개인 설정이라 주소에 넣지 않습니다.

## 배포

환경·배포 방식·점검 목록·되돌리기·브랜치 미리보기는 [배포 문서](DEPLOYMENT.md)에 있습니다. 여기에는 배포와 맞물린 구현만 적습니다.

- **화면별 HTML:** `bun run build`가 끝에 `scripts/route-html.mjs`를 돌려 관제·카탈로그·관측·이벤트의 제목·설명·OG가 다른 `dist/<화면>/index.html`과 `dist/404.html`(검색 제외)을 만듭니다. 없는 주소는 Cloudflare Pages가 `404.html`을 404 상태로 돌려줍니다(앱이 '찾을 수 없음' 화면을 그림). 화면을 더하면 `PAGES`에도 넣습니다(테스트가 라우터와 비교). 주소 규칙을 바꾸면 `bunx wrangler pages dev dist`로 확인합니다.
- **궤도 스냅샷 미리 받기:** `index.html`이 `/data/tle-snapshot.json`을 `preload`합니다(`as="fetch" crossorigin`이어야 `fetch()`가 재사용). 쓰지 않는 이벤트·404 HTML에서는 `route-html.mjs`가 뺍니다.
- **배포 직후 열린 탭:** 새 배포로 이전 빌드의 화면 조각이 사라지면, 열어 둔 탭에서 아직 안 받은 화면으로 갈 때 조각을 받지 못합니다. `app/providers/chunk-reload.ts`가 `vite:preloadError`와 라우터 오류에서 이를 잡아 가려던 주소로 한 번 새로고침합니다(10초 안에 다시 실패하면 멈춤, E2E `배포 직후`가 확인).

## 테스트

| 범위                    | 위치                                             | 내용                                                                                                                                                                                                                                                                                                           |
| ----------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 단위·컴포넌트           | `src/**/*.test.ts`                               | 궤도·천체 계산, 필터, 명령 지연, 각 컴포넌트                                                                                                                                                                                                                                                                   |
| 그리기 지문             | `*.paint.test.ts`, `EventPage.structure.test.ts` | 캔버스 2D 호출을 순서대로 적는 가짜 문맥(`shared/lib/test/recording-canvas.ts`)의 호출 수·해시로 별자리·지상 궤적 지도가 같은 그림을 그리는지, 이벤트 화면이 같은 문서 구조인지 지킵니다. 그림을 일부러 바꿨다면 `bunx vitest -u`로 갱신합니다                                                                 |
| 컴포넌트(실제 브라우저) | `src/**/*.cy.ts`                                 | Cypress 컴포넌트 테스트. jsdom이 그리지 못하는 지상 궤적 지도(2D 캔버스)와 3D 궤도(WebGL)가 실제로 그려지는지, 확대·전환 버튼이 그림을 바꾸는지, 닫으면 그리기를 멈추는지 확인합니다. `bun run test:component`                                                                                                 |
| 스토리                  | `src/**/*.story.vue`                             | 컴포넌트별 상태 (`bun run story:build`로 CI에서 빌드 확인)                                                                                                                                                                                                                                                     |
| E2E                     | `e2e/`                                           | 넘침, 프리로더, 모션 정지, 관제·카탈로그·관측 흐름, axe                                                                                                                                                                                                                                                        |
| 서비스 워커 E2E         | `e2e/pwa.spec.ts`                                | 한 번 방문해 서비스 워커가 설치된 뒤 네트워크를 통째로 끊고(`context.setOffline`) 일곱 화면과 404가 뜨는지, 저장소가 하나이고 `/histoire/`는 담지 않는지. 다른 E2E는 서비스 워커를 막고 돕니다(`serviceWorkers: 'block'`)                                                                                      |
| 오프라인 E2E            | `e2e/offline.spec.ts`                            | localhost 밖 요청을 모두 끊고(`.env` 없는 빌드) 모든 화면(404 포함)과 주요 상태(필터·위성 상세·통과 예측·우주 기상·소행성)가 오류 안내 없이 스냅샷으로 뜨는지, NOAA 장애(503·JSON 아님·형식 바뀜·무응답) 때 스냅샷과 오프라인 안내로 바뀌는지, 그 화면의 axe 검사. `bun run test:offline`(`test:e2e`에도 포함) |

E2E는 프로덕션 빌드(`bun run build`)를 대상으로 합니다. `4173` 포트에 서버가 떠 있으면 재사용합니다.

## 품질 예산

- **웹 글꼴:** 한글 글꼴은 글자 묶음마다 `@font-face`가 있어(약 480개) 선언만 CSS 118 kB(gzip)입니다. `src/app/styles/fonts.css`에 모으고 `main.ts`가 화면을 그린 뒤 `import()`로 따로 받아, 첫 화면 CSS가 116 kB에서 41 kB로 줄었습니다. 그 사이에는 `global.css`의 대체 글꼴로 보입니다. 글꼴을 더할 때는 `main.ts`가 아니라 이 파일에 넣습니다.
- **한글 글꼴(에이투지체):** 제목·본문 한글은 에이투지체(300·400·600·700·800)입니다. 원본과 라이선스는 `scripts/fonts/a2z/`, 설정은 `scripts/fonts/config.json`에 있습니다.
  - `bun run fonts`가 화면에 쓰인 한글·기호만 담은 화면 글자 파일(`src/app/styles/fonts/a2z.css`, 굵기마다 약 27KB)과, 나머지 글자를 글자 묶음으로 나눈 조각(`a2z-rest.css`)을 만듭니다. 화면 글자 파일에 있는 글자는 조각의 `unicode-range`에서 빼서 두 번 받지 않습니다.
  - 화면 글자로 세는 것: 소스의 문자열과 `.vue`·JSON·`index.html`의 한글·기호. 주석의 글자는 세지 않습니다(`.ts`는 문자열만, `.vue`는 스크립트의 문자열과 주석을 뺀 템플릿·스타일).
  - 화면 글자를 바꾸면 다시 실행하고, 빠진 글자가 있으면 `src/app/styles/fonts.test.ts`가 실패합니다.
  - 영문 제목·본문은 Saira Condensed의 영문 글자만(`latin-300`~`latin-800`) 받습니다. 이 변경으로 `fonts.css`가 118 kB에서 49 kB(gzip)로 줄었습니다.
- **좌표·시각 한글(나눔고딕코딩):** 같은 방식으로 화면 글자 파일(`src/app/styles/fonts/btq-coding.css`, 굵기마다 약 88KB, 힌팅 유지)을 만듭니다. 원본과 라이선스는 `scripts/fonts/nanum-gothic-coding/`에 있습니다.
  - 나눔 글꼴은 OFL 예약 글꼴 이름("Nanum")이 있어, 줄인 파일은 `scripts/fonts/rename-font.py`가 글꼴 안의 이름을 'BTQ Coding'으로 바꿉니다(`pip install fonttools brotli` 필요, 다른 파이썬은 `FONT_PYTHON=<경로> bun run fonts`). 저작권·라이선스 이름표는 남깁니다.
  - 나머지 조각은 만들지 않고(`rest: false`), 화면 글자 밖의 글자는 `--font-mono` 목록의 다음 글꼴인 fontsource 나눔고딕코딩 조각이 맡습니다. 이전에는 화면의 한글 라벨 때문에 조각 7\~12개(146\~240 KB)를 받았고, 이제는 1\~2개(86\~174 KB)를 받습니다.
- **셰이더 화면:** 화면 전체에 프래그먼트 셰이더를 그리는 곳은 `shared/lib`의 `createFullscreenShader`로 준비합니다. 이벤트·지구 무대는 그 위에 문맥 준비·해상도 조절·문맥 복구·그리기 루프·정리를 묶은 `shared/motion`의 `useShaderStage(canvas, { vertex, fragment, uniforms, write, … })`를 쓰고, 화면마다 다른 것(셰이더 글과 uniform 값 쓰기)만 넘깁니다. 퀘이사 배경은 포인터 처리가 달라 `createFullscreenShader`를 직접 씁니다.
- **Quasar CSS:** 전체 CSS(`quasar.prod.css`, 240 kB) 대신 `src/app/styles/quasar.sass`가 쓰는 컴포넌트·플러그인의 Sass만 묶습니다(157 kB, gzip 42 → 28 kB). 새 Quasar 컴포넌트를 쓰면 이 파일에 그 `.sass`를 더합니다(안에서 그리는 하위 컴포넌트 포함).
- **i18n:** 메시지는 빌드 때 미리 컴파일하므로 런타임 메시지 컴파일러를 빼고(`dropMessageCompiler`), 쓰지 않는 전역 컴포넌트(`i18n-t` 등)와 `v-t`도 설치하지 않습니다(`fullInstall: false`). 템플릿에서 `$t`·`i18n-t`를 쓰지 말고 `useI18n()`의 `t`를 씁니다.
- **번들 크기:** `bun run size`가 전체 JS 600 kB, 전체 CSS 140 kB(gzip)를 넘으면 실패합니다(JS 예산은 1.6.0에서 540 → 600 kB로 올림, 2026-12-07 사용자 결정). 기준은 `.size-limit.json`에 있습니다.
- **Vue 템플릿 접근성:** oxlint의 jsx-a11y는 Vue 템플릿을 보지 못해 `bun run lint`가 `eslint-plugin-vuejs-accessibility`도 돌립니다(`eslint.config.js`, 코드 규칙은 oxlint가 그대로 맡음). 지도·하늘 지도·분포도의 클릭과 검색 팔레트의 옵션은 위 키보드 대안이 있어 그 줄만 예외로 둡니다.
- **Lighthouse:** `bun run lhci`가 첫 화면·카탈로그·관제·관측소가 데스크톱 기준 성능 90·접근성 100·권장 사항 95·SEO 90점, LCP 2.5초·TBT 200ms·CLS 0.1 이하인지 3번씩 재서 확인합니다. 이벤트 화면은 권장 사항·SEO·CLS를 같은 기준으로 보고 성능은 경고만 남깁니다. 기준은 `lighthouserc.json`에 있습니다.
- **Lighthouse 모바일:** `bun run lhci:mobile`이 다섯 화면을 모바일 설정(느린 4G, CPU 4배 느림)으로 한 번씩 재고, 기준선을 쌓는 중이라 모두 경고로만 남깁니다(`lighthouserc.mobile.json`). 0.9.0 기준 모바일 성능은 홈 60·관제 75·이벤트 78점이었습니다.

### GPU가 없는 CI에서의 측정

첫 화면의 three.js 장면은 GPU가 없는 CI에서 소프트웨어로 그려 TBT가 10초까지 나옵니다(GPU가 있는 기기에서는 0~100ms). 그래서 첫 화면은 성능 점수와 LCP·TBT를 재지 않고 접근성·권장 사항·SEO·CLS만 봅니다.

관제 화면은 CI에서 CLS가 0.198로 나옵니다(로컬 0.01). 느린 기기에서 지도와 위성 데이터가 늦게 자리를 잡아 화면이 밀리는 것으로 보여 따로 고치고, 그때까지 경고로 둡니다.

### 품질 검사와 CI (1.5.2)

- **한 명령:** `bun run check`가 CI와 같은 검사를 차례로 돌립니다(`scripts/check.mjs`). 단계만 고를 수 있고(`bun run check static build`), CI는 단계를 작업으로 나눠 부릅니다. 로컬 Lighthouse는 결과를 공개 저장소에 올리지 않고 `.lighthouseci/reports`에만 남깁니다.
- **커버리지:** `bun run test:coverage`(Vitest v8). 로직 계층(`src/entities/*/lib`: 궤도·통과 예측·필터·천체·식 계산과 소행성·우주 기상 파서, `src/shared/api`)은 줄·문장·분기·함수 모두 80%, 전체는 1.5.2 측정값(줄 75·문장 74·분기 66·함수 73%) 아래로 내려가면 실패합니다(`vite.config.ts`의 `coverage.thresholds`). CI는 표를 실행 요약에 씁니다(`scripts/coverage-summary.mjs`).
- **시각 회귀:** `e2e/visual/`의 화면 9장 + 패널 2장(데스크톱·모바일)과 Histoire 스토리의 모든 변형을 `toHaveScreenshot`으로 비교합니다.
  - 흔들림 막기: 시각을 2026-11-27 12:00Z로 멈추고, 궤도·소행성·우주 기상은 `e2e/visual/fixtures/`의 고정 사본을 쓰고(주간 스냅샷 갱신으로 깨지지 않게), 캔버스(WebGL·three.js·2D 그림)는 가리고, 동작 줄이기로 GSAP 연출을 끕니다. 계속 움직이는 것이 본체인 스토리(셰이더·three.js·회전 도식·전환 연출)는 비교에서 뺍니다.
  - 실행: 글자 렌더링이 운영체제마다 달라 기준 이미지는 Playwright 공식 Docker 이미지에서만 만들고 비교합니다. `bun run build && bun run story:build` 뒤 `bun run test:visual:docker`(화면을 일부러 바꿨다면 `-- --update-snapshots`). CI는 같은 이미지의 컨테이너에서 돌리고, 실패하면 차이 이미지를 7일 동안 올립니다.
  - Apple Silicon: Docker가 arm64라 작은 글자의 안티에일리어싱이 CI(x86_64)와 조금 다를 수 있습니다. 로컬 비교가 글자만 어긋나면 PR의 CI 결과물 `visual-diff`의 `*-actual.png`(재시도와 같은 이미지인지 확인)를 기준 이미지로 씁니다(1.5.2에서 스토리 11장을 이렇게 맞춤).
- **3D 화면 성능:** `e2e/performance.spec.ts`가 홈·관제 지구본·지구·이벤트를 연출을 켠 채 열어 LCP·CLS·긴 작업과 3초 동안의 프레임(평균 fps, 95번째 프레임 시간)을 잽니다. 기준은 GPU 없는 CI에서만 걸고(로컬은 기록만), Lighthouse 기준과 번들 예산은 그대로입니다.
- **번들 여유:** 차트 눈금을 d3-scale 대신 `shared/lib/scale.ts`(같은 식의 일차·로그 변환과 UTC 정시 눈금)로 그려 d3-scale·d3-format·d3-time·d3-time-format이 번들에서 빠졌습니다(전체 JS 536.6 → 527.6 kB).

### 첫 화면의 알려진 접근성 문제

Lighthouse가 첫 화면에서 두 가지를 찾았습니다. 디자인을 바꿔야 해서 따로 고치고, 그때까지 첫 화면만 두 항목을 경고로 둡니다(접근성 점수 기준 90).

- **명도 대비(KWCAG 5.4.3):** 스크롤로 하나씩 드러나는 선언문 글자가 드러나기 전에는 불투명도 0.16이라 대비가 1.44:1입니다.
- **조작 크기(KWCAG 6.1.3):** 겹쳐 쌓인 카테고리 카드 덱의 링크가 서로 가려 누를 수 있는 영역이 0.1px까지 줄어듭니다.

두 검사 모두 프로덕션 빌드가 먼저 있어야 하며, CI는 빌드 뒤에 돌립니다.

## 모니터링

`src/app/main.ts`가 화면을 그리기 전에 `app/monitoring`을 켜고(Vue가 잡은 컴포넌트 오류는 `app.config.errorHandler`에서 보냄), Sentry와 web-vitals는 나중에 따로 받습니다. Sentry는 페이지를 다 받은 뒤(load) 브라우저가 한가할 때 받고, load가 10초 안에 오지 않으면 그때 바로 받습니다.

| 환경 변수         | 내용                                                                                                                                                  |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_SENTRY_DSN` | 있으면 처리하지 못한 오류와 나쁜(poor) Web Vitals를 Sentry로 보냅니다. 없으면 Sentry를 번들에 넣지 않고, 개발 모드에서 Web Vitals를 콘솔에만 찍습니다 |

- Sentry에는 오류 내용만 보내고 사용자 정보·쿠키·헤더·쿼리 문자열, 방문 기록(세션), 이동·클릭 기록(브레드크럼), 콘솔 기록은 모으지 않습니다. 오류에 붙는 콜백 인수, Error가 아닌 일반 객체로 거부된 Promise의 필드 값(`extra.__serialized__`), 주소의 `#` 뒤도 보내기 전에 지웁니다. Sentry를 받기 전에 난 오류는 모아 두었다가 처리되지 않은 오류로 보냅니다.
- 쓰는 함수만 `sentry.ts`에서 다시 내보내 약 31 kB(gzip)로 받습니다. 모듈 전체를 불러오면 리플레이·피드백까지 들어가 140 kB가 됩니다.
- 브라우저 오류만 모읍니다. 서버에서 난 오류는 호스팅의 로그로 확인합니다.

## 의존성 갱신 (Dependabot)

`.github/dependabot.yml`이 bun 패키지는 매주 부 버전·패치를 한 PR로 묶어 올리고, 주 버전은 패키지마다 따로 PR을 엽니다. GitHub Actions는 주 버전까지 매달 한 PR로 묶어 올립니다. 주 버전이 든 PR은 변경 내역을 확인하고 CI가 통과할 때만 병합합니다.

다음 주 버전은 받지 않습니다(이유는 설정 파일 주석과 위의 'Vite 버전').

| 패키지                                   | 머무는 버전 | 이유                                                                        |
| ---------------------------------------- | ----------- | --------------------------------------------------------------------------- |
| `vite`, `@quasar/vite-plugin`, `cypress` | 7, 1, 15    | Histoire 1.0 베타가 Vite 7만 지원. 나머지는 다음 주 버전이 Vite 8을 요구    |
| `typescript`                             | 6           | TypeScript 7은 JS API가 없어 vue-tsc·typescript-eslint가 아직 지원하지 않음 |
