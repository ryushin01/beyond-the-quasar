<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import { onBeforeUnmount, onMounted, ref } from 'vue'

import { goToSection, useMotionPreference, useSmoothScroll } from '@/shared/motion'

import { activeChapter, CHAPTERS, sectionId } from '../lib/chapters'
import EarthCopy from './EarthCopy.vue'
import EarthHud from './EarthHud.vue'
import EarthRail from './EarthRail.vue'
import EarthStage from './EarthStage.vue'

useSmoothScroll()
const { enabled } = useMotionPreference()

/** 스크롤이 멈춘 뒤 가장 가까운 장에 맞춰 서기까지 기다리는 시간 */
const SETTLE_MS = 180

const root = ref<HTMLElement>()
const active = ref(0)
let frame = 0
let settle = 0

function scrolled(): number {
  return root.value ? -root.value.getBoundingClientRect().top : 0
}

function measure(): void {
  frame = 0
  active.value = activeChapter(scrolled(), window.innerHeight)
}

/** 참고 사이트는 한 번 굴리면 한 장씩 넘어갑니다. 여기서는 스크롤을 막지 않고, 멈춘 자리에서 가까운 장으로 맞춰 섭니다. */
function snap(): void {
  settle = 0
  if (!enabled.value) return
  const offset = scrolled()
  const viewport = window.innerHeight
  if (offset < 0 || offset > viewport * (CHAPTERS.length - 1)) return
  const index = activeChapter(offset, viewport)
  if (Math.abs(offset - index * viewport) < 4) return
  const chapter = CHAPTERS[index]
  if (chapter) goToSection(sectionId(chapter))
}

function onScroll(): void {
  if (!frame) frame = requestAnimationFrame(measure)
  clearTimeout(settle)
  settle = window.setTimeout(snap, SETTLE_MS)
}

function next(): void {
  const chapter = CHAPTERS[active.value + 1] ?? CHAPTERS[0]
  goToSection(sectionId(chapter))
}

useEventListener(window, 'scroll', onScroll, { passive: true })
// 창 크기가 바뀔 때는 장만 다시 고르고 맞춰 서지는 않습니다(Lighthouse 전체 화면 캡처처럼 화면 높이가 크게 바뀔 때 스크롤이 튀지 않게).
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
    <div class="earth__sticky">
      <EarthStage :active="active" />
    </div>
    <EarthHud :active="active" @next="next" />
    <div class="earth__copies">
      <EarthCopy v-for="(chapter, index) in CHAPTERS" :key="chapter" :chapter="chapter" :active="active === index" :first="index === 0" />
    </div>
    <EarthRail :active="active" />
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
.earth {
  /* 참고 사이트는 화면 폭 1920px을 기준으로 모든 크기를 비례해 줄입니다. 좁은 화면은 414px 기준입니다. */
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

  /* 반투명 헤더 뒤로 장면이 이어지도록 본문 여백을 되돌립니다 */
  margin-top: calc(-1 * var(--chrome-height));
  background: #020a18;
  color: var(--earth-ink);
}

.earth__sticky,
.earth__copies {
  position: sticky;
  top: 0;
  height: 100svh;
  margin-bottom: -100svh;
  overflow: hidden;
}

.earth__copies {
  z-index: 2;
  pointer-events: none;
}

.earth__section {
  height: 100svh;
}

.earth__section:focus {
  outline: none;
}

@media (width <= 767px) {
  .earth {
    --u: calc(100vw / 414);
    --frame: calc(12 * var(--u));
    --bevel: calc(26 * var(--u));
    --bar: calc(80 * var(--u));
  }
}
</style>
