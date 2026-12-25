# 운영 런북

운영은 Cloudflare Pages의 정적 사이트(https://beyond-the-quasar-ryushin01.pages.dev/)입니다. 서버·DB가 없어 운영 문제는 배포 실패, 스냅샷 갱신 실패, 배포 직후 옛 화면, 외부 자료(NOAA) 장애로 한정됩니다.

## 확인할 곳

| 무엇                  | 어디서                                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------ |
| 배포 상태             | `gh run list -w deploy.yml`과 Cloudflare Pages `beyond-the-quasar-ryushin01` 배포 목록(병합 커밋 기준) |
| 운영 응답             | `curl -I https://beyond-the-quasar-ryushin01.pages.dev/`와 각 화면 주소                                |
| CI·스냅샷 워크플로    | `gh run list`(CI, **Refresh TLE**), `gh pr checks`                                                     |
| 스냅샷 갱신 실패 알림 | 저장소 이슈(`refresh-tle.yml`이 같은 제목의 열린 이슈에 댓글로 알림)                                   |
| 브라우저 오류         | Sentry(`VITE_SENTRY_DSN`을 빌드에 넣었을 때만)                                                         |

## 심각도

| 등급 | 예                                      | 조치               |
| ---- | --------------------------------------- | ------------------ |
| 높음 | 사이트가 열리지 않거나 화면이 비어 있음 | 바로 되돌리기      |
| 중간 | 한 화면·패널만 오작동, 스냅샷 갱신 실패 | 수정 PR, 수동 갱신 |
| 낮음 | 문구·표시 문제                          | 다음 배포          |

## 되돌리기

[DEPLOYMENT.md](DEPLOYMENT.md#되돌리기)의 순서를 따릅니다.

## 자주 생기는 문제

### 궤도 스냅샷이 오래됨(갱신 실패 이슈가 열림)

- 화면은 오래된 궤도로 계속 그립니다. Actions에서 **Refresh TLE**를 수동 실행해 보고, 실패 로그에서 CelesTrak 응답과 `bun run test:snapshot` 결과를 확인합니다. 로컬에서는 `bun run data:tle`. 받을 때 기원이 45일 넘은 항목은 제외합니다.
- 소행성(`data:neo`), 우주 기상(`data:space-weather`), 커밋 기록(`data:commits`)은 실패해도 궤도 갱신을 막지 않고 기존 스냅샷이 남습니다. 이때는 "보조 스냅샷 갱신 실패" 이슈가 열리고(1.13.3), 실행 요약 표에 스냅샷마다 받은 시각이 남습니다. 커밋 은하수의 기준일(화면 머리의 스냅샷 날짜)이 오래됐다면 실행 기록의 '커밋 스냅샷' 단계를 봅니다.

### 우주 기상 패널에 "오프라인 데이터로 표시 중"이 뜸

- NOAA SWPC에 닿지 못한 것(오프라인·차단·8초 시간 초과·형식 오류)이며 스냅샷으로 대신 보여 주는 정상 동작입니다. 15분 뒤 다시 받을 때 닿으면 실시간 값으로 바뀝니다. 계속 그렇다면 NOAA 응답 형식이 바뀌었는지 `parseScales`·`parseKp`를 확인합니다.

### 배포 직후 열어 둔 탭에서 화면이 멈춤

- 새 배포로 이전 빌드의 화면 조각이 사라져 생깁니다. `app/providers/chunk-reload.ts`가 가려던 주소로 한 번 새로고침합니다(10초 안에 다시 실패하면 멈추고, 10분 동안 두 번까지만 함). 직접 새로고침하면 새 버전을 받습니다.

### 배포했는데 옛 화면이 보임(서비스 워커)

- 화면 이동(HTML)은 네트워크를 먼저 보므로 온라인이면 늘 새 배포를 받습니다. 옛 화면이 보이면 그 기기가 오프라인이거나 서버에 닿지 못한 것입니다.
- 서비스 워커를 지우고 확인하려면 개발자 도구 Application → Service Workers → Unregister, Storage → Clear site data. 서비스 워커를 급히 끄려면 `src/app/main.ts`의 `registerOfflineCache()` 호출을 빼고, 이미 설치된 브라우저를 위해 `public/sw.js`를 "저장소를 지우고 스스로 등록 해제"하는 내용으로 바꿔 배포합니다.

### 뒤로 가기를 눌렀는데 스크롤이 맨 위로 감

- `App.vue`의 import 순서가 바뀌었는지 봅니다. `./providers/router`가 `@/shared/motion`보다 먼저 와야 합니다([개발 가이드](DEVELOPMENT.md#코드-주석)). E2E `flows.spec.ts`의 "뒤로 가면 이전 스크롤 위치로 돌아온다"가 이 문제를 잡습니다.

### 새 외부 주소가 CSP에 막힘

- 콘솔에 CSP 위반이 보이면 `public/_headers`의 `connect-src` 등에 그 주소를 넣고 E2E `security.spec.ts`를 통과시킵니다.

### 시각 회귀 테스트가 CI에서만 실패

- 기준 이미지는 Linux(x86_64) 결과물입니다. 화면을 의도해서 바꿨다면 `bun run test:visual:docker -- --update-snapshots`로 다시 만듭니다(Docker 필요).

## 사후 분석

문제를 수습한 뒤 원인·영향·조치를 PR 본문과 `CHANGELOG.md`에 남기고, 재발 방지 테스트를 함께 넣습니다.
