# 보안 정책

## 지원 범위

Beyond the Quasar는 로그인·서버·사용자 데이터가 없는 공개 데이터 기반 포트폴리오 웹 앱입니다. 실제 위성과 연결되지 않으며 통과 예측·근접 거리는 참고 값입니다. 보안 수정은 `main`의 최신 버전에만 합니다.

## 취약점 제보

- 저장소 Security 탭 → Report a vulnerability(비공개 제보)로 알려 주세요. 공개 이슈에 취약점 내용을 쓰지 마세요.
- 제보에는 영향 범위, 재현 순서, 확인한 버전(`package.json`의 `version`)을 포함해 주세요.

## 비밀값

- 이 저장소는 비밀값을 쓰지 않습니다. 환경 변수는 `VITE_SENTRY_DSN`(공개돼도 되는 수집 주소), `VITE_HISTOIRE_URL`(선택), 빌드용 `HISTOIRE_BASE`뿐입니다.
- 비밀값을 `VITE_*` 변수에 넣지 않습니다(클라이언트 번들에 들어갑니다). `.env*`의 실제 값과 유료 키를 커밋하지 않습니다.
- 스냅샷 갱신 워크플로(`refresh-tle.yml`)는 `GITHUB_TOKEN` 권한(`contents: write`, `issues: write`)만 쓰고 커밋 작성자는 ryushin01로 설정합니다.

## 입력 검사

- 주소 상태(`?sat=` 등)는 허용 목록으로 걸러 받고 `router.replace`로 씁니다. `localStorage` 값은 `readStorage`·`readStorageList`와 검사 함수로 읽어, 손상됐거나 옛 형식이면 기본값을 씁니다.
- 외부 자료(우주 기상 JSON, 스냅샷)는 `parseScales`·`parseKp` 같은 검사 함수를 거치고, 이상하면 스냅샷으로 대신 보여 줍니다. 궤도 스냅샷은 줄마다 번호·이름·TLE·분류·임무를 검사해 깨진 줄만 버립니다. 스냅샷 스크립트도 응답이 이상하면 기존 파일을 그대로 둡니다.
- 일정(`.ics`)·관측 일지(CSV)는 브라우저에서 만들고 서버로 보내지 않습니다.

## 보안 헤더와 CSP

`public/_headers`(Cloudflare Pages)가 설정합니다(E2E `security.spec.ts`가 CSP 위반이 없는지 확인).

- 모든 응답: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`.
- 앱 화면(Histoire 문서 제외): `Content-Security-Policy`(`default-src 'self'`, 스크립트는 같은 출처만, `connect-src`는 NOAA SWPC와 Sentry 수집 주소만, `object-src 'none'`, `frame-ancestors 'none'` 등), `Permissions-Policy`(카메라·마이크·결제·USB 막음, 위치는 이 사이트만), `Cross-Origin-Opener-Policy: same-origin`.
- 인라인 스타일은 Vue·Quasar·GSAP가 쓰므로 허용합니다. 외부 주소를 더하면 CSP에도 함께 넣습니다.

## 개인정보

- 위치는 관측지 선택에서 '현재 위치'를 고를 때만 묻고, 좌표를 소수 둘째 자리(약 1 km)로 줄여 이 브라우저에만 저장합니다.
- Sentry에는 오류 내용만 보내고 사용자 정보·쿠키·헤더·쿼리 문자열·방문 기록·클릭 기록·콘솔 기록은 모으지 않습니다. DSN이 없으면 Sentry를 번들에 넣지 않습니다.

## 의존성

- Dependabot PR은 그대로 병합하지 않고 변경 내역을 확인한 뒤 같은 변경을 ryushin01 커밋으로 다시 만들어 병합합니다.
- 버전 고정은 `package.json`의 `overrides`와 [개발 가이드](docs/development.md#의존성-갱신-dependabot)에 이유와 함께 있습니다.
