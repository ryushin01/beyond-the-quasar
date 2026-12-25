# 배포

화면별 HTML, 배포 직후 열린 탭 처리 같은 구현 설명은 [개발 가이드의 배포](DEVELOPMENT.md#배포)에 있습니다. 이 문서는 환경, 점검 목록, 되돌리기만 다룹니다.

## 환경

| 환경     | 주소                                                                              | 배포 방식                                                                                                                              |
| -------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 운영     | https://beyond-the-quasar-ryushin01.pages.dev/ (Histoire: `/histoire/index.html`) | Cloudflare Pages 프로젝트 `beyond-the-quasar-ryushin01`, `main` 병합마다 `deploy.yml`이 `bun run build:site` → `wrangler pages deploy` |
| 미리보기 | 없음                                                                              | PR 미리보기는 없음(배포 워크플로가 `main`에서만 돎)                                                                                    |
| 로컬     | http://localhost:5173(`bun run dev`), http://localhost:4173(`bun run preview`)    | -                                                                                                                                      |

- 설치는 `bun install --frozen-lockfile`, 결과 폴더는 `dist`입니다.
- 환경 변수는 `VITE_SENTRY_DSN`(선택, 공개돼도 되는 값), `VITE_HISTOIRE_URL`(선택), 빌드용 `HISTOIRE_BASE`뿐입니다. 비밀값은 없습니다.
- 주간 스냅샷(`refresh-tle.yml`, 월요일)은 `main`이 아니라 `data/snapshots` 브랜치에 올라가고, 배포 워크플로가 빌드 전에 그 브랜치의 스냅샷 네 파일을 덮어씁니다(1.13.1. `main`은 필수 검사 규칙으로 직접 푸시가 막혀 있음)([INTEGRATION.md](INTEGRATION.md)).
- PR 미리보기 배포는 없고 PR에서는 CI 검사만 돕니다. 꼭 필요하면 이 Mac에서 `bunx wrangler pages deploy dist --project-name beyond-the-quasar-ryushin01 --branch <브랜치>`로 브랜치 미리보기를 올립니다.
- 2026-12-06 Vercel(Hobby) 팀이 무료 사용량 초과로 멈춰 Cloudflare Pages로 옮겼습니다. 응답 헤더는 `public/_headers`, 시크릿은 `CLOUDFLARE_API_TOKEN`(Pages 편집 권한만)·`CLOUDFLARE_ACCOUNT_ID`입니다. 시크릿이 없거나 Actions가 막히면 이 Mac에서 `bun run build:site && bunx wrangler pages deploy dist --project-name beyond-the-quasar-ryushin01 --branch main`으로 올립니다.

## 배포 전 점검

- [ ] `bun run check`를 통과했습니다(CI도 같은 단계로 돌고 PR이 통과해야 병합).
- [ ] 새 화면은 `scripts/route-html.mjs`의 `PAGES`에 넣었습니다.
- [ ] 외부 주소를 더했다면 `public/_headers`의 CSP에도 넣었습니다(E2E `security.spec.ts`가 확인).
- [ ] 번들 예산(JS 600 kB, CSS 140 kB)과 Lighthouse 기준을 바꾸지 않았습니다.
- [ ] 버전·`CHANGELOG.md`·README 배지가 맞습니다.

## 배포 뒤 확인

- 운영 주소와 `/control`, `/catalog`, `/observatory`, `/earth`, `/event`, `/galaxy`, `/histoire/index.html`이 200인지 확인합니다(`curl -I`).
- 없는 주소는 404 상태에서 앱의 '찾을 수 없음' 화면이 뜹니다.

## 되돌리기

1. Cloudflare 대시보드(Workers & Pages → `beyond-the-quasar-ryushin01` → Deployments)에서 직전 정상 배포를 Rollback으로 되돌립니다.
2. 코드로 되돌릴 때는 문제 커밋을 `git revert`한 PR을 만들어 병합합니다. 새 병합이 새 배포를 만듭니다.
3. 스냅샷 갱신이 문제라면 `data/snapshots` 브랜치를 지우고(`git push origin --delete data/snapshots`) Deploy 워크플로를 다시 돌립니다. 그러면 `main`의 스냅샷으로 빌드합니다.
