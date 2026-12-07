<script setup lang="ts">
// 이벤트 화면입니다. 배경 장면은 화면에 고정돼 있고, 네 장(신호·일정·지평선·귀환)을 스크롤하는 위치에 따라 배경이 바뀝니다.
import { useEventListener } from '@vueuse/core'
import { onBeforeUnmount, ref, useTemplateRef } from 'vue'

import { EASE, gsap, introDone, useGsapContext, useMotionPreference, useSmoothScroll } from '@/shared/motion'

import { CHAPTERS, sectionId } from '../lib/chapters'
import { readScene, type SceneState } from '../lib/scene'
import CalendarChapter from './CalendarChapter.vue'
import EventHud from './EventHud.vue'
import EventRail from './EventRail.vue'
import EventStage from './EventStage.vue'
import HorizonChapter from './HorizonChapter.vue'
import ReturnChapter from './ReturnChapter.vue'
import SignalChapter from './SignalChapter.vue'

useSmoothScroll()
const { enabled } = useMotionPreference()

const root = useTemplateRef<HTMLElement>('root')
// 지금 장면 값(배경 셰이더와 목차·띠에 넘김)
const scene = ref<SceneState>({ mix: 0, fall: 0, dim: 0, active: 0 })
// 예약한 프레임 번호
let frame = 0

// 구역들의 위치를 재서 장면 값을 계산합니다.
function measure(): void {
  frame = 0
  const tops = CHAPTERS.map((chapter) => document.getElementById(sectionId(chapter))?.getBoundingClientRect().top ?? 0)
  scene.value = readScene({ tops, viewport: window.innerHeight, motion: enabled.value })
}

// [성능] 스크롤 이벤트가 여러 번 와도 위치 재기는 프레임당 한 번만 합니다.
function schedule(): void {
  if (!frame) frame = requestAnimationFrame(measure)
}

// 글이 화면에 들어올 때 아래에서 떠오르는 연출을 붙입니다([data-reveal] 표시가 있는 요소마다).
// 인트로(프리로더)가 끝난 뒤에 다시 만들고, 만들기 전에는 모션과 상관없이 장면 값을 한 번 잽니다(before).
useGsapContext(
  root,
  () => {
    gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((element) => {
      gsap.from(element, {
        y: 36,
        autoAlpha: 0,
        duration: 1.1,
        ease: EASE.out,
        // 요소의 위가 화면의 88% 지점에 닿으면 한 번만 재생
        scrollTrigger: { trigger: element, start: 'top 88%', once: true },
      })
    })
  },
  { watch: [introDone], before: schedule },
)

useEventListener(window, 'scroll', schedule, { passive: true })
useEventListener(window, 'resize', schedule, { passive: true })

onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<template>
  <div ref="root" class="event scope-dark">
    <!-- 화면에 고정되는 층: 배경 장면 → 테두리·아래 띠 → 왼쪽 목차 -->
    <div class="event__sticky">
      <EventStage :mix="scene.mix" :fall="scene.fall" :dim="scene.dim" />
    </div>
    <EventHud :active="scene.active" />
    <EventRail :active="scene.active" />

    <!-- 스크롤되는 본문: 장 네 개 -->
    <SignalChapter />
    <CalendarChapter />
    <HorizonChapter />
    <ReturnChapter />
  </div>
</template>

<style scoped>
/* 화면 전체. 깎는 모서리 크기·글자색·선 색·테두리 간격을 변수로 두어 자식 컴포넌트가 함께 씁니다.
   margin-top을 머리글 높이만큼 당겨 반투명 머리글 뒤로 장면이 이어지게 합니다. */
.event {
  --cut: 1.125rem;
  --hud-text: #e2e2e2;
  --hud-dim: #6b6b6b;
  --hud-body: #9c9c9c;
  --hud-line: rgb(191 191 191 / 30%);
  --frame-inset: 1rem;

  position: relative;
  margin-top: calc(-1 * var(--chrome-height));
  background: #00030c;
  color: var(--hud-text);
}

/* 화면에 붙어 따라오는 층. 높이만큼 음수 여백을 주어 문서 길이를 늘리지 않고 본문과 겹칩니다. */
.event__sticky {
  position: sticky;
  top: 0;
  height: 100svh;
  margin-bottom: -100svh;
  overflow: hidden;
}

/* 테두리와 아래 띠는 본문 위에 둡니다(구역마다의 어두운 막에 묻히지 않게). 마우스 조작은 통과시킵니다. */
.event__sticky--hud {
  z-index: 3;
  pointer-events: none;
}

/* 장(章)의 공통 배치입니다. 자식 컴포넌트의 "바깥 요소"에는 부모의 scoped 스타일도 적용되므로 여기서 정할 수 있습니다.
   장마다 따로 두면 우선순위가 엇갈릴 수 있어 배치는 이 한곳에 모았습니다. */
.chapter {
  position: relative;
  z-index: 2;
  display: grid;
  min-height: 100svh;
  padding: calc(var(--chrome-height) + 2.5rem) clamp(1.75rem, 12vw, 11rem) 6rem;
}

/* 코드로 초점을 옮기는 구역이라 초점 테두리를 그리지 않습니다. */
.chapter:focus {
  outline: none;
}

/* 신호 장: 글을 아래쪽 가운데에. overflow: clip은 가로 넘침을 자르되 sticky 배치를 깨지 않습니다(hidden은 깨뜨림). */
.chapter--signal {
  overflow: clip;
  place-items: end center;
  text-align: center;
}

/* 일정 장: 세로 가운데 */
.chapter--calendar {
  align-items: center;
}

/* 지평선 장: 아래쪽 */
.chapter--horizon {
  align-items: end;
}

/* 귀환 장: 가운데. 아래로 갈수록 검게 덮어 블랙홀 안으로 들어간 느낌을 줍니다. */
.chapter--return {
  place-items: center center;
  text-align: center;
  background: linear-gradient(to bottom, transparent, #000 80%);
}

/* 아래는 여러 장이 함께 쓰는 모양입니다(:deep으로 자식 컴포넌트 안쪽에 적용).
   작은 머리글 */
.event :deep(.eyebrow) {
  margin: 0 0 0.75rem;
  color: var(--hud-text);
  font: 500 0.75rem/1.5 var(--font-mono);
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

/* 큰 제목의 두 줄을 줄마다 따로 */
.event :deep(.horizon__title span) {
  display: block;
}

/* 가늘고 넓은 큰 제목 */
.event :deep(.horizon__title) {
  margin: 0;
  color: #fff;
  font: 200 clamp(2.125rem, 5.4vw, 4.75rem) / 1.14 var(--font-display);
  font-stretch: 118%;
  letter-spacing: 0.06em;
}

/* 모서리를 깎은 링크 단추. 깎인 모양은 장식 층(::before·::after)에만 적용해 초점 테두리가 잘리지 않게 합니다. */
.event :deep(.cut-link) {
  position: relative;
  isolation: isolate;
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  min-height: 3rem;
  padding: 0 1.5rem;
  color: #fff;
  font: 600 0.8125rem var(--font-mono);
  text-decoration: none;
  text-transform: uppercase;
}

/* 두 장식 층이 함께 쓰는 깎인 모양 */
.event :deep(.cut-link::before),
.event :deep(.cut-link::after) {
  content: '';
  position: absolute;
  z-index: -1;
  clip-path: polygon(0.75rem 0, 100% 0, 100% calc(100% - 0.75rem), calc(100% - 0.75rem) 100%, 0 100%, 0 0.75rem);
  transition: background-color 0.25s ease;
}

/* 바깥 층: 테두리 색 */
.event :deep(.cut-link::before) {
  inset: 0;
  background: var(--hud-line);
}

/* 안쪽 층: 바탕 */
.event :deep(.cut-link::after) {
  inset: 1px;
  background: #06102f;
}

/* 호버하면 바탕이 강조색으로 */
.event :deep(.cut-link:hover::after) {
  background: #1a3fe0;
}

/* 링크 앞의 작은 네모 */
.event :deep(.cut-link__mark) {
  width: 0.4375rem;
  height: 0.4375rem;
  background: var(--signal-text);
}

/* 세로로 쌓이는 화면: 글이 블랙홀을 덮지 않도록 지평선 장의 위쪽을 비웁니다. */
@media (width <= 1000px) {
  .chapter--horizon {
    padding-top: 48svh;
  }
}

/* 좁은 화면: 좌우 여백을 줄입니다. */
@media (width <= 899px) {
  .chapter {
    padding-inline: 1.75rem;
  }
}
</style>
