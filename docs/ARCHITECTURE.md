# 아키텍처

## 시스템 개요

서버가 없는 정적 웹 앱입니다. Vue 3.5 + Quasar 2 + Vite 7로 빌드하고 Cloudflare Pages에 정적 파일로 배포합니다. 궤도·소행성 자료는 저장소의 스냅샷이고, 실행 중 외부 요청은 우주 기상(NOAA SWPC)뿐입니다.

| 주소           | 화면                                  |
| -------------- | ------------------------------------- |
| `/`            | 홈(별자리, 진행 바)                   |
| `/control`     | 관제(추적 위성, 통과 예측, 원격 측정) |
| `/catalog`     | 카탈로그(필터, 궤도 분포도, 3D 궤도)  |
| `/observatory` | 관측(하늘 지도, 일식·월식, 우주 위협) |
| `/earth`       | 우주에서 지구를 보다                  |
| `/event`       | 이벤트 일정                           |
| `/galaxy`      | 커밋 은하수                           |

`scripts/route-html.mjs`가 빌드 끝에 화면별 HTML(제목·설명·OG가 다름)과 `404.html`을 만듭니다.

## 계층(FSD)

`src/app → pages → widgets → features → entities → shared` 순서로, 위 층은 아래 층만 가져옵니다(Steiger는 쓰지 않음).

- `pages`: catalog, control, earth, event, galaxy, home, not-found, observatory
- `widgets`: 지상 궤적 지도, 3D 궤도, 하늘 지도, 임무 패널, 우주 위협, 머리글·바닥글 등 화면 조각 25개
- `features`: 위성 필터, 검색 팔레트, 명령 전송, 통과 일정 내보내기, 관측 일지, 관측지 변경, 임무 시계 배속, 관심 위성, 링크 복사, 환경 설정, Histoire 바로가기
- `entities`: satellite, asteroid, space-weather, commit, observer, sky, clock — 도메인 모델과 계산(`lib`)
- `shared`: `api`(ofetch 기반 `http`), `config`, `i18n`(vue-i18n), `lib`(서식·저장소·눈금·달력 파일·시간 상수), `motion`(GSAP·Lenis 규칙, 보일 때만 도는 그리기 루프 `useVisibleFrameLoop`, WebGL 무대 `useShaderStage`), `ui`(DataRow, PanelFrame, ScrambleText, ToggleChip)
- `app`: 진입(`main.ts`), 모니터링, provider(청크 재시도 등), 전역 스타일

## 데이터와 상태

- 궤도: `public/data/tle-snapshot.json`을 읽어(줄마다 번호·이름·TLE·분류·임무를 검사해 깨진 줄은 버림) satellite.js로 계산합니다. 소행성은 `neo-snapshot.json`, 우주 기상은 NOAA에서 받다가 실패하면 `space-weather-snapshot.json`을 씁니다. 커밋 은하수는 `commits-snapshot.json`(GitHub API로 받은 공개 저장소의 커밋·가지 기록)만 읽습니다. 자세히는 [INTEGRATION.md](INTEGRATION.md).
- 서버 상태는 TanStack Query(`@tanstack/vue-query`), 전역 UI 상태는 Pinia, 설정은 `localStorage`(`readStorage`로 형식 검사)와 주소 상태(허용 목록으로 걸러 `router.replace`)입니다.
- 3D(three.js)·캔버스·지도(d3)는 `useVisibleFrameLoop`로 보일 때만 그리고, WebGL은 context lost/restored를 처리합니다(이벤트·지구 무대는 `useShaderStage`가 맡음). 매 프레임 되풀이되는 계산(같은 시각의 위성 위치, 테마 색 읽기, 통과 예측의 같은 초 계산)은 기억해 두고 다시 씁니다. 서비스 워커(`public/sw.js`)는 화면 HTML·JS·CSS·화면 글자 글꼴·스냅샷을 미리 저장해 한 번 방문한 뒤에는 네트워크 없이도 열리게 합니다(HTML·스냅샷은 네트워크 먼저, `/assets/*`는 저장해 둔 것 먼저). 관제 화면의 통과 예측·통과 일정·근접 위성처럼 오래 걸리는 계산은 웹 워커(`entities/satellite/lib/orbit.worker.ts`, `useOrbitJob`)가 하고, Worker를 쓸 수 없으면 메인 스레드에서 같은 함수를 돌립니다. GSAP은 `gsap.context` 안에서만 쓰고 모션 줄이기를 따릅니다.

## 배포 구조

Cloudflare Pages 프로젝트 `beyond-the-quasar-ryushin01`에 `main` 병합 때만 `bun run build:site`(앱 + Histoire를 `/histoire/`에 합침)로 배포합니다. 자세히는 [DEPLOYMENT.md](DEPLOYMENT.md).

## 결정 기록

- [ADR-001: Vue 3 + Quasar + Vite 정적 앱, 공개 데이터 스냅샷과 FSD 구조](adr/001-vue-quasar-fsd-static-snapshots.md)
