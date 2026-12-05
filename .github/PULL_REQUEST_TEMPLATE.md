## 요약

<!-- 무엇을 왜 바꿨는지 1~3줄 -->

## 변경 사항

-

## 화면 변경 (있을 때)

<!-- 전/후 스크린샷. 시각 회귀 기준 이미지를 바꿨다면 그 사실도 적어 주세요 -->

## 확인

- [ ] `bun run check`(static · build · e2e · visual · lighthouse · component)를 로컬에서 통과했습니다.
- [ ] 버그 수정이면 고치기 전에 실패하는 테스트를 넣었습니다.
- [ ] 화면 글자를 바꿨다면 `bun run fonts`를 다시 돌렸습니다.
- [ ] 새 화면은 `scripts/route-html.mjs`의 `PAGES`와 `vercel.json` rewrite에 넣었고, 외부 주소를 더했다면 CSP에도 넣었습니다.
- [ ] 오프라인 E2E(`e2e/offline.spec.ts`)와 axe 검사를 통과했습니다.
- [ ] 비밀값·`.env`를 커밋하지 않았고 `eslint-disable`·`--no-verify`로 검사를 피하지 않았습니다.
- [ ] 번들 예산(`.size-limit.json`)과 Lighthouse 기준(`lighthouserc*.json`)을 바꾸지 않았습니다.
- [ ] 버전을 올렸으면 `package.json`·README 배지·`CHANGELOG.md`를 맞췄습니다.
