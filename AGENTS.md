# Beyond the Quasar — 에이전트 작업 안내

이 저장소의 규칙입니다. 자세한 내용은 `README.md`, `docs/DEVELOPMENT.md`, `CHANGELOG.md`에 있고, 구조·연동·배포·운영은 `docs/ARCHITECTURE.md`, `docs/INTEGRATION.md`, `docs/DEPLOYMENT.md`, `docs/RUNBOOK.md`, `docs/DESIGN_SYSTEM.md`, `docs/adr/`, `SECURITY.md`, `ROADMAP.md`에 있습니다.

## 1. 프로젝트 개요

- 군사·항법·기상·통신 위성을 추적하고 오늘 밤의 하늘을 관측하는 위성 관제·천체 관측 웹 앱입니다. 공개 데이터(TLE)로 동작하는 포트폴리오용 시뮬레이션이며 실제 위성과 연결되지 않습니다.
- 화면 축(웹 앱): 홈, 관제, 카탈로그, 관측, 우주에서 지구를 보다, 이벤트, 커밋 은하수(`/galaxy`)
- 운영: https://beyond-the-quasar-ryushin01.pages.dev/ · Histoire: `/histoire/index.html`

## 2. 기술 스택과 구조

- Vue 3.5, Quasar 2, TypeScript 6, Vite 7, Vue Router 5, Pinia 4, TanStack Query 5, VueUse, UnoCSS, vue-i18n 11, satellite.js 7, Astronomy Engine, d3, three.js, GSAP·Lenis, Sentry(DSN이 있을 때만), Histoire
- Feature-Sliced Design: `src/app → pages → widgets → features → entities → shared` 순서로, 위 층은 아래 층만 가져옵니다(Steiger는 쓰지 않음).
- `public/data/`는 궤도·소행성·우주 기상 스냅샷(`tle-snapshot.json`, `neo-snapshot.json`, `space-weather-snapshot.json`)입니다. 궤도·소행성은 실행 중 외부로 요청하지 않고(CelesTrak 이용 규칙), 실행 중 외부 요청은 우주 기상(NOAA SWPC)뿐이며 실패하면 스냅샷으로 대신 보여 줍니다(`.env` 없이·오프라인에서도 모든 화면이 뜸). `scripts/`는 스냅샷·글꼴·화면별 HTML 생성 스크립트입니다.

## 3. 설치·개발 명령

- 패키지 매니저: Bun(`packageManager` `bun@1.4.4`), CI의 Node.js는 `.nvmrc`(26)
- `bun install` → `bun run dev`(http://localhost:5173) / `bun run preview`(`:4173`) / `bun run story:dev`(Histoire)
- 환경 변수(이름만): `VITE_SENTRY_DSN`, `VITE_HISTOIRE_URL`(선택), 빌드용 `HISTOIRE_BASE`
- 데이터·자산: `bun run data:tle`, `bun run data:neo`, `bun run data:space-weather`, `bun run data:commits`(커밋 은하수 스냅샷, GitHub API, 주간 워크플로가 함께 받음), `bun run fonts`(화면 글자를 바꾼 뒤), `bun run screenshots`(먼저 `build:site` 뒤 `preview`)

## 4. 검사·테스트 명령

| 명령                                    | 내용                                                                                                  |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `bun run lint`                          | oxlint(`src`, `e2e`) + ESLint(Vue 템플릿 접근성)                                                      |
| `bun run typecheck`                     | vue-tsc(앱, Cypress)                                                                                  |
| `bun run test`                          | 단위·컴포넌트·그리기 지문(Vitest)                                                                     |
| `bun run build` / `build:site`          | 타입 검사 후 빌드와 화면별 HTML / Histoire를 `/histoire/`에 합침                                      |
| `bun run story:build`                   | Histoire 빌드                                                                                         |
| `bun run test:e2e`                      | 프로덕션 빌드 E2E(넘침, 흐름, axe, CSP, 오프라인, 서비스 워커) (먼저 `build`, 빈 포트는 `E2E_PORT`)   |
| `bun run test:offline`                  | 오프라인 E2E만(`e2e/offline.spec.ts`, localhost 밖 요청을 모두 막음, 404·주요 상태·NOAA 장애 포함)    |
| `bun run size` / `lhci` / `lhci:mobile` | 번들 예산(JS 600 kB, CSS 140 kB) / Lighthouse 데스크톱 / 모바일(경고만)                               |
| `bun run test:component`                | Cypress 컴포넌트(캔버스·WebGL 실제 브라우저)                                                          |
| `bun run test:coverage`                 | 단위 테스트 + v8 커버리지(로직 `entities/*/lib`·`shared/api` 80%, 전체는 기준선 아래로 못 내려감)     |
| `bun run test:visual:docker`            | 시각 회귀(화면 데스크톱·모바일 + Histoire 스토리), Linux Docker에서만. 갱신은 `-- --update-snapshots` |
| `bun run check [단계…]`                 | CI와 같은 검사 전체(`static`·`build`·`e2e`·`visual`·`lighthouse`·`component`), CI도 이것을 부름       |

- CI(`.github/workflows/ci.yml`)는 `bun run check <단계>`를 작업으로 나눠 동시에 돌립니다: static·build·component가 먼저, build 결과(dist·.histoire/dist)를 받아 E2E(2개로 샤딩)·시각 회귀(Playwright 컨테이너)·Lighthouse(데스크톱 주소 3묶음 + 모바일)가 이어서. 마지막 `verify`가 결과를 모읍니다. 문서만 바뀐 PR은 `changes` 작업이 가려 무거운 작업을 건너뛰고 서식 검사(`docs-format`, `bun run format:check`)만 한 뒤 `verify`가 성공으로 끝납니다(보호 규칙의 필수 검사는 `verify`로 겁니다).
- 번들 예산(`.size-limit.json`)과 Lighthouse 기준(`lighthouserc*.json`)은 사용자 결정 없이 바꾸지 않습니다.
- 그림을 일부러 바꿨다면 그리기 지문 스냅샷을 `bunx vitest -u`로 갱신합니다.
- 테스트 원칙: 구현 세부가 아니라 사용자가 보는 동작을 검사하고, 요소는 되도록 역할·이름으로 찾습니다(Playwright `getByRole`). 표준과 다른 점: 컴포넌트 단위 테스트는 Testing Library가 아니라 Vue Test Utils(`@vue/test-utils`) + Vitest(jsdom)를 쓰고, 캔버스·WebGL은 Cypress 컴포넌트 테스트로 봅니다. 화면 흐름은 Playwright E2E, 접근성은 axe(`@axe-core/playwright`)로 검사합니다. 버그를 고치면 고치기 전에 실패하는 테스트를 함께 넣습니다.

## 5. 코드 스타일

- 모션: GSAP 코드는 `gsap.context` 안에 두고 언마운트 때 되돌립니다(`useGsapContext`). `useMotionPreference().enabled`가 거짓이면 연출을 만들지 않고, 기본 CSS는 연출 없이도 완성된 화면이어야 합니다. 이징은 `shared/motion`의 `EASE`, CSS는 `--ease-out`. 매 프레임 그리는 캔버스는 `useVisibleFrameLoop`, WebGL은 context lost/restored를 처리합니다.
- 주석: 소스에 설명 주석을 둡니다(1.5.7). 새 주석은 의미 있는 줄에만 달고(뻔한 줄 생략), 데이터·생성 파일은 맨 위 설명만 둡니다. 기존 주석은 그대로 둡니다. 템플릿의 HTML 주석은 루트 요소 안쪽에 두고, 셰이더(GLSL) 문자열 안에는 설명을 쓰지 않습니다(번들·글꼴에 실림, TypeScript 주석으로). `App.vue`는 `./providers/router`를 `@/shared/motion`보다 먼저 가져옵니다(순서가 바뀌면 뒤로 가기 스크롤 복원이 깨짐). 자세히는 `docs/DEVELOPMENT.md`의 '코드 주석'.
- Vue 3.5 문법을 씁니다: `useTemplateRef`, 반응형 props 구조 분해(감시할 때는 `() => prop`), `onWatcherCleanup`, `useId`. 이벤트·타이머는 VueUse(`useEventListener`·`useIntervalFn`·`useTimeoutFn`)로 달아 정리를 맡깁니다. 화면 전체 셰이더는 `shared/motion`의 `useShaderStage`를 씁니다.
- i18n: 템플릿에서 `$t`·`i18n-t`를 쓰지 않고 `useI18n()`의 `t`를 씁니다. 새 Quasar 컴포넌트를 쓰면 `src/app/styles/quasar.sass`에 그 `.sass`를 더하고, 글꼴은 `src/app/styles/fonts.css`에 넣습니다.
- `localStorage`는 `readStorage`·`readStorageList`로 읽고, 저장 형식을 바꾸면 검사 함수도 함께 바꿉니다. 주소 상태는 허용 목록으로 걸러 `router.replace`로 씁니다.
- 접근성 표준은 WCAG 2.2·KWCAG 2.2, 자동 검사는 `eslint-plugin-vuejs-accessibility`(Vue 템플릿)와 axe(E2E)입니다. 다만 **2026-11-10부터 이 프로젝트는 접근성을 기준에서 뺍니다**(사용자 결정, 공통 규칙보다 우선). 참고 디자인과 부딪히는 접근성 보정은 하지 않고, 디자인과 충돌하는 axe 규칙은 끕니다(1.2.0에서 `color-contrast`를 axe·Lighthouse 데스크톱에서 끔). 기존 구현(본문 바로가기, 키보드 대안, 모션 정지, 화면 전환 뒤 `main` 초점, `html[lang]` 등)은 유지하고 남은 axe 검사는 통과시킵니다.
- 정해 둔 예외(점검 시 고치지도 묻지도 않음): ① 명도 대비 — 강조색 #1a3fe0 등 디자인 색을 그대로 두고 axe `color-contrast`(`e2e/accessibility.spec.ts`·`e2e/offline.spec.ts`)와 Lighthouse `color-contrast`(`lighthouserc.json`)만 끔(2026-11-10·1.2.0 결정). ② 마우스용 지름길 — 지도·분포도·하늘 지도·명령 팔레트 항목을 누르는 동작은 옆 목록·입력란으로 키보드 대안이 있어 그 줄에서만 `vuejs-accessibility` 규칙을 끔(`GroundTrackMap.vue`·`OrbitScatter.vue`·`SkyDome.vue`·`CommandPaletteBody.vue`, 각 줄 위에 이유 주석). 새 화면에서 같은 예외가 필요하면 키보드 대안을 먼저 두고 이유 주석과 함께 이 목록에 더합니다.
- TypeScript strict(`tsconfig.json`의 `"strict": true`, `noUncheckedIndexedAccess`)를 유지하고 `any`·`as` 단언·`@ts-ignore`를 피합니다. 외부 입력(주소 값, `localStorage`, 받은 스냅샷)은 허용 목록·검사 함수로 걸러 받습니다.
- 린트·서식: oxlint + ESLint(`eslint.config.js`, 끝에 `eslint-config-prettier`) + Stylelint(`.stylelintrc.json`, `stylelint-config-standard`·`recommended-vue`, 클래스 이름은 kebab-case·BEM 허용, 상태 값에서 온 modifier는 camelCase 허용) + Prettier(`.prettierrc.json`: 세미콜론 없음, 작은따옴표, `printWidth` 140, Markdown 포함)입니다. 커밋 때 husky가 lint-staged로 바뀐 파일에만 oxlint·ESLint·Stylelint(`--fix`)와 Prettier를 돌립니다(`prepare`가 설치, CI에서는 실패해도 넘어감). 훅은 그 전에 gitleaks로 커밋할 변경에 비밀값이 있는지 보고(설치돼 있을 때만, `brew install gitleaks`), CI는 커밋 기록 전체를 봅니다.

## 6. Git·PR

- 흐름: GitHub Flow. `main`에 직접 커밋·푸시하지 않고(주간 스냅샷 갱신 워크플로 `refresh-tle.yml`도 1.13.1부터 `main`이 아니라 스냅샷 전용 브랜치 `data/snapshots`에 올림), 최신 `main`에서 브랜치를 만들어 PR로만 병합합니다. PR은 목적 하나로 작게 만들고 본문에 무엇·왜·검사 결과를 적습니다.
- 브랜치 이름: `feat/…`, `fix/…`, `refactor/…`, `docs/…`, `test/…`, `chore/…`, `release/…`(예: `release/1.0.0`)
- 커밋 메시지: Conventional Commits `<타입>: <한국어 요약>`, 타입은 `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `style`, `chore`, `ci`, `build`. 버전을 올린 커밋은 끝에 `(x.y.z)`를 붙입니다. 호환이 깨지면 본문에 `BREAKING CHANGE:`를 적습니다.
  - 실제 예) `feat: 강조색을 코발트 #1a3fe0 한 가지로 (1.2.0)`, `fix: 공유 미리보기 이미지의 옛 로고를 쿼사르 사진으로 (1.0.1)`
  - 본문에 무엇을 왜 바꿨는지와 확인 결과를 적습니다.
- 기여자는 ryushin01만 남깁니다(2026-11-21 사용자 결정). 커밋 작성자는 항상 `ryushin0 <141554987+ryushin01@users.noreply.github.com>`이고, 이 저장소는 백엔드 코드가 없어 `Co-Authored-By` 줄을 넣지 않습니다.
  - GitHub Actions가 커밋하는 워크플로(`refresh-tle.yml`)는 작성자를 ryushin01로 설정합니다(`github-actions[bot]` 금지).
  - Dependabot PR은 그대로 병합하지 않습니다. 변경 내역을 확인하고 같은 변경을 ryushin01 커밋으로 다시 만들어 병합합니다(병합 커밋 작성자가 dependabot이 되지 않게).
- 버전: Semantic Versioning(주.부.수). 기능·수정 PR은 `package.json`의 `version`과 README의 version 배지를 함께 맞춥니다. 문서만 바뀐 PR은 버전을 올리지 않습니다.
- 변경 기록: `CHANGELOG.md`(제목 "버전 기록"), 최신 버전을 위에 두고 `## x.y.z (YYYY-MM-DD)` 아래 한 줄 요약과 `-` 목록으로 적습니다. 표준(Keep a Changelog)과 다른 점: 날짜를 괄호로 쓰고, `[Unreleased]` 절과 추가·변경·수정·제거 소제목이 없습니다.
- 병합은 merge commit(`Merge pull request #N from ...`). CI가 통과하면 바로 병합하고 CodeRabbit 리뷰는 기다리지 않습니다.

## 7. 배포·릴리스

- Cloudflare Pages 프로젝트 `beyond-the-quasar-ryushin01`(2026-12-06 Vercel에서 옮김). `main`에 병합하면 `.github/workflows/deploy.yml`이 `bun run build:site` 뒤 `wrangler pages deploy`로 올립니다(시크릿 `CLOUDFLARE_API_TOKEN`·`CLOUDFLARE_ACCOUNT_ID`). PR 미리보기는 없습니다. 주간 궤도 스냅샷 커밋(`refresh-tle.yml`, 월요일)은 커밋한 뒤 배포 워크플로를 직접 부릅니다. 응답 헤더는 `public/_headers`입니다.
- 서비스 워커(`public/sw.js`, 1.10.0)가 화면을 저장해 한 번 방문한 뒤에는 네트워크 없이도 열립니다. 미리 받을 파일의 규칙은 `scripts/build-sw.mjs`의 `isPrecached`·`latinFontFiles`(빌드 끝에 `dist/sw.js`에 넣음), 등록은 `src/app/offline`(프로덕션만)입니다. E2E는 서비스 워커를 막고 돌리고 `e2e/pwa.spec.ts`에서만 켭니다.
- 화면을 더하면 `scripts/route-html.mjs`의 `PAGES`에 넣습니다(화면마다 `dist/<화면>/index.html`이 생겨 Pages가 그대로 냅니다). 외부 주소를 더하면 `public/_headers`의 CSP에도 넣습니다(E2E `security.spec.ts`가 확인).
- 데모 모드 없음: 로그인·서버가 없는 공개 데이터 앱이라 운영 주소가 곧 데모입니다.
- 릴리스: 태그·GitHub 릴리스 `vX.Y.Z`(제목도 같음), 대상은 병합 커밋 전체 SHA, 본문은 CHANGELOG의 해당 절.
- 릴리스 뒤 백업 `bash ~/Documents/Archive/Backup/backup.sh`, 보관함 `01_Projects/beyond-the-quasar/Beyond the Quasar v1.0.0 고도화 계획.md`에 진행 기록, 소개가 바뀌면 프로필 `ryushin01/ryushin01` README 표 갱신.

## 8. 보안·주의사항

- 절대 금지: 비밀값을 `VITE_*`에 넣기(클라이언트 번들에 들어감), `.env*` 실제 값·유료 키 커밋, `eslint-disable`·`--no-verify`로 검사 우회(5절의 정해 둔 예외만 허용), `main` 직접 푸시.
- 먼저 묻기: 새 런타임 의존성 추가, 빌드 설정(`vite.config.ts`·`public/_headers`·CI·배포 워크플로) 변경.
- CI·배포·릴리스 상태는 명령 결과(`gh run`, `gh release`, `curl`)로 확인한 뒤에만 말합니다.
- 버전 고정: Histoire 1.0 beta가 Vite 7만 지원해 `vite` 7.3(`overrides`와 같은 버전, `scripts/vite-pin.test.mjs`가 확인), `@quasar/vite-plugin` 1.x, Cypress 15, `typescript` 6, `three`·`@types/three` 0.187.0에 둡니다.
- `satellite.js` 7의 WASM 모듈은 `vite.config.ts`의 `satelliteJsWithoutWasm`이 빼므로 그 플러그인을 지우지 않습니다.
- 정찰 임무는 "공개 자료 기준"으로 표시하고 비공개 위성의 궤도 추정치는 쓰지 않습니다. 통과 예측·근접 거리는 참고 값입니다.
- 한글 글꼴 라이선스: 나눔고딕코딩을 줄인 파일은 OFL 예약 이름 때문에 'BTQ Coding'으로 이름을 바꾸고, 저작권·라이선스 이름표는 남깁니다.

## 9. 공통 규칙

규칙은 3계층입니다. 1층 전역(`~/.claude/CLAUDE.md`, OpenCode는 `~/.config/opencode/AGENTS.md`로 같은 파일) → 2층 ryushin01 공통(`~/Documents/GitHub/CLAUDE.md`, Claude Code만 읽음) → 3층 이 파일. 충돌하면 이 파일이 우선합니다. 2층을 읽지 못하는 도구를 위해 핵심을 아래에 요약합니다.

- 답변·커밋·PR·문서는 한국어로 씁니다.
- 허락을 묻지 않고 끝까지 진행한 뒤 결과를 한 번에 보고합니다(비용·비밀값·디자인 결정·되돌릴 수 없는 공개 행동은 보고만).
- 사용자의 진행 중인 작업을 보호합니다. 로컬에 커밋하지 않은 변경이 있으면 `git worktree add`로 따로 작업하고 끝나면 지웁니다.
- 다른 세션에 보내는 공지는 ryushin01 그룹 세션에만 보냅니다.

## 10. 결정·WBS

- 질문·답·결정 전문은 [`docs/DECISIONS.md`](docs/DECISIONS.md)에 남기고, 핵심 결정만 아래에 한 줄로 더합니다.
- 작업 분해는 파트별 [`docs/wbs/`](docs/wbs/README.md)에 씁니다.

### 결정

- 아직 없음
