# 배포

화면별 HTML, 배포 직후 열린 탭 처리 같은 구현 설명은 [개발 가이드의 배포](development.md#배포)에 있습니다. 이 문서는 환경, 점검 목록, 되돌리기만 다룹니다.

## 환경

| 환경     | 주소                                                                               | 배포 방식                                                                                |
| -------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 운영     | https://beyond-the-quasar-ryushin01.vercel.app/ (Histoire: `/histoire/index.html`) | Vercel 프로젝트 `beyond-the-quasar`, `main` 병합마다 `bun run build:site`(`vercel.json`) |
| 미리보기 | 없음                                                                               | PR 미리보기는 끔(`vercel.json`의 `git.deploymentEnabled`: `main`만 true)                 |
| 로컬     | http://localhost:5173(`bun run dev`), http://localhost:4173(`bun run preview`)     | -                                                                                        |

- 설치는 `bun install --frozen-lockfile`, 결과 폴더는 `dist`입니다.
- 환경 변수는 `VITE_SENTRY_DSN`(선택, 공개돼도 되는 값), `VITE_HISTOIRE_URL`(선택), 빌드용 `HISTOIRE_BASE`뿐입니다. 비밀값은 없습니다.
- 주간 스냅샷 커밋(`refresh-tle.yml`, 월요일)도 `main`에 올라가 같은 경로로 배포됩니다([INTEGRATION.md](INTEGRATION.md)).
- Vercel Hobby는 계정 전체 하루 100회 배포 한도가 있어 푸시를 모읍니다.

## 배포 전 점검

- [ ] `bun run check`를 통과했습니다(CI도 같은 단계로 돌고 PR이 통과해야 병합).
- [ ] 새 화면은 `scripts/route-html.mjs`의 `PAGES`와 `vercel.json` rewrite에 넣었습니다.
- [ ] 외부 주소를 더했다면 `vercel.json`의 CSP에도 넣었습니다(E2E `security.spec.ts`가 확인).
- [ ] 번들 예산(JS 540 kB, CSS 140 kB)과 Lighthouse 기준을 바꾸지 않았습니다.
- [ ] 버전·`CHANGELOG.md`·README 배지가 맞습니다.

## 배포 뒤 확인

- 운영 주소와 `/control`, `/catalog`, `/observatory`, `/earth`, `/event`, `/histoire/index.html`이 200인지 확인합니다(`curl -I`).
- 없는 주소는 404 상태에서 앱의 '찾을 수 없음' 화면이 뜹니다.

## 되돌리기

1. Vercel 대시보드에서 직전 정상 배포를 프로덕션으로 되돌립니다.
2. 코드로 되돌릴 때는 문제 커밋을 `git revert`한 PR을 만들어 병합합니다. 새 병합이 새 배포를 만듭니다.
3. 스냅샷 갱신 커밋이 문제라면 `public/data/`의 세 파일을 직전 커밋으로 되돌립니다.
