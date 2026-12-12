# ADR-001: Vue 3 + Quasar + Vite 정적 앱, 공개 데이터 스냅샷과 FSD 구조

- 상태: 채택
- 날짜: 2026-11-07(0.3.0 기록이 남은 시점 기준)

## 1. 배경

군사·항법·기상·통신 위성을 추적하고 오늘 밤의 하늘을 관측하는 관제 웹 앱을 포트폴리오로 공개해야 합니다. 로그인·서버·유료 API 없이 동작해야 하고, 인터넷이 끊겨도 모든 화면이 내용과 함께 보여야 합니다.

## 2. 검토한 대안

- 서버가 CelesTrak·NASA에서 받아 중계하는 백엔드
- 방문자 브라우저가 실행 중에 궤도 자료를 직접 요청

## 3. 결정

- Vue 3.5 + Quasar 2 + Vite 7 정적 앱(Vercel 배포, 2026-12-06부터 Cloudflare Pages), 상태는 Pinia·TanStack Query, 스타일은 UnoCSS, 3D는 three.js, 궤도 계산은 satellite.js·Astronomy Engine.
- 궤도(TLE)·근지구 소행성은 `public/data/`의 스냅샷만 읽고, `refresh-tle.yml`이 매주 월요일 받아 검사한 뒤 커밋합니다. 실행 중 외부 요청은 우주 기상(NOAA SWPC)뿐이며 실패하면 스냅샷으로 대신합니다.
- Feature-Sliced Design(`app → pages → widgets → features → entities → shared`)으로 나눕니다.
- 코드 검사는 oxlint, Vue 템플릿 접근성은 ESLint(`eslint-plugin-vuejs-accessibility`)가 맡습니다.

## 4. 선택 이유

- CelesTrak 이용 규칙(같은 데이터 반복 요청 제한)을 지키면서 백엔드 없이 배포할 수 있습니다([개발 가이드](../DEVELOPMENT.md#궤도-데이터)).
- 스냅샷이 저장소에 있어 `.env` 없이·오프라인에서도 모든 화면이 뜹니다.
- NASA/JPL 소행성 API는 브라우저에서 부를 수 없어(CORS 없음) 스냅샷이 유일한 방법입니다.

## 5. 트레이드오프

- TLE는 시간이 지나면 오차가 커지므로 매주 갱신하고, 기원이 45일 넘은 항목은 받을 때 제외합니다. 갱신이 실패하면 화면은 오래된 궤도로 계속 그리므로 실패 알림 이슈를 엽니다.
- Histoire 1.0 베타가 Vite 7만 지원해 Vite·Cypress·TypeScript 버전이 고정됩니다([개발 가이드](../DEVELOPMENT.md#의존성-갱신-dependabot)).
