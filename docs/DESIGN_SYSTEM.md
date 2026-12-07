# 디자인 시스템

EnduroSat Space Service(endurosat.com)를 참고한 어두운 관제 화면입니다. 토큰은 `src/app/styles/global.css`의 CSS 변수이고 스타일은 컴포넌트의 scoped CSS와 UnoCSS, Quasar 컴포넌트(`src/app/styles/quasar.sass`에 쓰는 것만 포함)입니다.

## 색(어두운 테마가 기본 / 밝은 테마)

| 토큰                       | 어두운 테마        | 밝은 테마          | 쓰임                 |
| -------------------------- | ------------------ | ------------------ | -------------------- |
| `--paper` / `--raised`     | `#000` / `#0b0b0d` | `#fff` / `#f4f4f2` | 바탕                 |
| `--ink` / `--muted`        | `#fff` / `#a3a3a3` | `#000` / `#5a5a5a` | 글자                 |
| `--line` / `--line-strong` | 흰색 14% / 32%     | 검정 14% / 40%     | 선                   |
| `--signal` / `--on-signal` | `#1a3fe0` / `#fff` | `#1a3fe0` / `#fff` | 강조(코발트 한 가지) |
| `--alert`                  | `#ffb224`          | `#8a5200`          | 주의(앰버)           |

`:root`·`[data-theme='dark']`·`.scope-dark`가 어두운 값을, `[data-theme='light']`·`.scope-light`가 밝은 값을 정합니다. `.scope-invert`는 지금 테마의 반대 값으로 뒤집는 구역입니다. 화면 여백은 `--gutter`·`--margin`(900px 이상에서 커짐)입니다.

## 글꼴

제목·본문은 영문 Saira Condensed(라틴 300~800) + 한글 에이투지체, 좌표·시각은 Roboto Mono Variable + BTQ Coding(나눔고딕코딩을 줄인 파일)입니다(`--font-display`, `--font-sans`, `--font-mono`). 「우주에서 지구를 보다」와 위성 카탈로그 화면은 영문에 Hanken Grotesk를, 지구 화면의 아래 띠는 Commit Mono를 씁니다. 웹 글꼴을 받기 전에는 운영체제 글꼴로 대체합니다. 화면 글자를 바꾸면 `bun run fonts`를 다시 돌립니다(빠지면 `src/app/styles/fonts.test.ts` 실패). 나눔고딕코딩은 OFL 예약 이름 때문에 이름을 바꾸고 저작권 표기는 남깁니다.

## 모션

GSAP 코드는 `gsap.context` 안에 두고(`useGsapContext`), `useMotionPreference().enabled`가 거짓이면 연출을 만들지 않습니다. 이징은 `shared/motion`의 `EASE`, CSS는 `--ease-out`입니다. 기본 CSS는 연출 없이도 완성된 화면이어야 합니다.

## 공용 컴포넌트(`src/shared/ui`)

`DataRow`(라벨-값 한 줄), `PanelFrame`(제목이 있는 패널 틀), `ScrambleText`(글자를 섞어 드러내는 텍스트), `ToggleChip`(켜고 끄는 칩). 컴포넌트마다 Histoire 스토리(`*.story.vue`)가 있고, 시각 회귀 테스트가 모든 스토리 변형을 비교합니다.
