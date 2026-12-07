<script setup lang="ts">
// 「우주에서 지구를 보다」 화면입니다. 배경 장면·글·목차·테두리는 화면에 고정돼 있고, 보이지 않는 여섯 구역을 스크롤하는 양에 따라 장이 바뀝니다.
import { useEventListener } from '@vueuse/core'
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'

import { goToSection, useMotionPreference, useSmoothScroll } from '@/shared/motion'

import { activeChapter, CHAPTERS, sectionId } from '../lib/chapters'
import EarthCopy from './EarthCopy.vue'
import EarthHud from './EarthHud.vue'
import EarthRail from './EarthRail.vue'
import EarthStage from './EarthStage.vue'

useSmoothScroll()
const { enabled } = useMotionPreference()

// 스크롤이 멈춘 뒤 가까운 장에 맞춰 서기까지 기다리는 시간(ms)
const SETTLE_MS = 180

const root = useTemplateRef<HTMLElement>('root')
// 지금 장의 순번
const active = ref(0)
// 예약한 프레임 번호와 "멈춤" 타이머 번호
let frame = 0
let settle = 0

// 이 화면 안에서 스크롤한 양(px). 화면 맨 위에서 루트 요소의 위까지의 거리를 뒤집은 값입니다.
function scrolled(): number {
  return root.value ? -root.value.getBoundingClientRect().top : 0
}

// 지금 장을 다시 고릅니다.
function measure(): void {
  frame = 0
  active.value = activeChapter(scrolled(), window.innerHeight)
}

// 스크롤이 멈추면 가장 가까운 장에 맞춰 섭니다. 스크롤 자체는 막지 않습니다(휠 한 번에 한 장씩 강제로 넘기지 않음).
function snap(): void {
  settle = 0
  // 모션이 꺼져 있으면 화면을 저절로 움직이지 않습니다.
  if (!enabled.value) return
  const offset = scrolled()
  const viewport = window.innerHeight
  // 이 화면의 범위 밖(위·아래로 벗어남)이면 하지 않습니다.
  if (offset < 0 || offset > viewport * (CHAPTERS.length - 1)) return
  const index = activeChapter(offset, viewport)
  // 이미 거의 맞아 있으면(4px 안) 하지 않습니다.
  if (Math.abs(offset - index * viewport) < 4) return
  const chapter = CHAPTERS[index]
  if (chapter) goToSection(sectionId(chapter))
}

// 스크롤할 때: 장 고르기는 프레임당 한 번만 하고, "멈춤" 타이머를 다시 겁니다(디바운스: 마지막 스크롤 뒤 180ms가 지나야 snap).
function onScroll(): void {
  if (!frame) frame = requestAnimationFrame(measure)
  clearTimeout(settle)
  settle = window.setTimeout(snap, SETTLE_MS)
}

// "다음" 단추: 다음 장으로, 마지막 장이면 첫 장으로
function next(): void {
  const chapter = CHAPTERS[active.value + 1] ?? CHAPTERS[0]
  goToSection(sectionId(chapter))
}

useEventListener(window, 'scroll', onScroll, { passive: true })
// 창 크기가 바뀔 때는 장만 다시 고르고 맞춰 서지는 않습니다.
// (Lighthouse의 전체 화면 캡처처럼 화면 높이가 크게 바뀔 때 스크롤이 튀지 않게 하려는 것입니다.)
useEventListener(
  window,
  'resize',
  () => {
    if (!frame) frame = requestAnimationFrame(measure)
  },
  { passive: true },
)

onMounted(measure)
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  clearTimeout(settle)
})
</script>

<template>
  <div ref="root" class="earth">
    <!-- 화면에 고정되는 층들: 배경 장면 → 테두리·아래 띠 → 장마다의 글 → 왼쪽 목차 -->
    <div class="earth__sticky">
      <EarthStage :active="active" />
    </div>
    <EarthHud :active="active" @next="next" />
    <div class="earth__copies">
      <EarthCopy v-for="(chapter, index) in CHAPTERS" :key="chapter" :chapter="chapter" :active="active === index" :first="index === 0" />
    </div>
    <EarthRail :active="active" />
    <!-- 스크롤 길이를 만드는 빈 구역들(장마다 화면 한 칸). id로 이동할 수 있고, 이름은 그 장의 제목을 가리킵니다. -->
    <section
      v-for="chapter in CHAPTERS"
      :id="sectionId(chapter)"
      :key="chapter"
      class="earth__section"
      tabindex="-1"
      :aria-labelledby="`${sectionId(chapter)}-title`"
    />
  </div>
</template>

<style scoped>
/* 화면 전체. 이 화면의 모든 크기는 --u의 배수로 적습니다: 화면 폭 1920px일 때 1px이 되는 단위라, 화면 폭에 비례해 전체가 줄어듭니다.
   색·글꼴·테두리 간격도 변수로 두어 자식 컴포넌트가 함께 씁니다. margin-top을 머리글 높이만큼 당겨 반투명 머리글 뒤로 장면이 이어지게 합니다. */
.earth {
  --u: calc(100vw / 1920);
  --earth-ink: #d5e0ff;
  --earth-line: rgb(213 224 255 / 10%);
  --earth-sans: 'Hanken Grotesk', 'A2Z', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif;
  --earth-mono: 'Commit Mono', 'BTQ Coding', 'Nanum Gothic Coding', ui-monospace, monospace;
  --frame: calc(40 * var(--u));
  --frame-top: calc(var(--chrome-height) + 0.5rem);
  --bevel: calc(40 * var(--u));
  --bar: calc(64 * var(--u));

  position: relative;
  margin-top: calc(-1 * var(--chrome-height));
  background: #020a18;
  color: var(--earth-ink);
}

/* 화면에 붙어 따라오는 층. 높이만큼 음수 여백을 주어 문서 길이를 늘리지 않고 아래 구역들과 겹칩니다. */
.earth__sticky,
.earth__copies {
  position: sticky;
  top: 0;
  height: 100svh;
  margin-bottom: -100svh;
  overflow: hidden;
}

/* 글 층은 장면 위에 두고, 층 자체는 마우스 조작을 통과시킵니다. */
.earth__copies {
  z-index: 2;
  pointer-events: none;
}

/* 빈 구역: 화면 한 칸 높이 */
.earth__section {
  height: 100svh;
}

/* 코드로 초점을 옮기는 구역이라 초점 테두리를 그리지 않습니다. */
.earth__section:focus {
  outline: none;
}

/* 좁은 화면: 기준 폭을 414px로 바꾸고 테두리·띠 크기를 다시 정합니다. */
@media (width <= 767px) {
  .earth {
    --u: calc(100vw / 414);
    --frame: calc(12 * var(--u));
    --bevel: calc(26 * var(--u));
    --bar: calc(80 * var(--u));
  }
}
</style>
