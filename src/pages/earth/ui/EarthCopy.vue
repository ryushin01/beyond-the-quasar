<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { EASE, gsap, introDone, useMotionPreference } from '@/shared/motion'
import { ScrambleText } from '@/shared/ui'

import { CHAPTER_LINKS, type Chapter, sectionId, splitWords } from '../lib/chapters'

const props = defineProps<{ chapter: Chapter; active: boolean; first?: boolean }>()

const { t } = useI18n()
const { enabled } = useMotionPreference()
const root = ref<HTMLElement>()
/** 나가는 연출이 끝날 때까지 보이게 둡니다. */
const leaving = ref(false)

const lines = computed(() => [splitWords(t(`earth.${props.chapter}.titleA`)), splitWords(t(`earth.${props.chapter}.titleB`))])
const link = computed(() => CHAPTER_LINKS[props.chapter])
const title = computed(() => `${t(`earth.${props.chapter}.titleA`)} ${t(`earth.${props.chapter}.titleB`)}`)
const headingId = computed(() => `${sectionId(props.chapter)}-title`)

let context: gsap.Context | undefined

function stop(): void {
  context?.revert()
  context = undefined
}

/** 참고 사이트처럼 글자가 제각기 깜박이며 켜지고, 본문은 아래에서 떠오릅니다. */
function enter(): void {
  stop()
  leaving.value = false
  if (!enabled.value || !root.value) return
  context = gsap.context(() => {
    gsap.fromTo(
      '.copy__letter',
      { opacity: 0 },
      { keyframes: { opacity: [0, 1, 0.2, 1] }, duration: 0.24, ease: 'none', stagger: { each: 0.028, from: 'random' }, delay: 0.55 },
    )
    gsap.fromTo('.copy__body', { y: 30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 1, ease: EASE.out, delay: 0.85 })
    gsap.fromTo('.copy__cta, .copy__eyebrow', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, ease: 'none', delay: 1.05 })
  }, root.value)
}

/** 글자가 무작위 순서로 꺼지며 다음 장에 자리를 내줍니다. */
function leave(): void {
  stop()
  if (!enabled.value || !root.value) return
  leaving.value = true
  context = gsap.context(() => {
    gsap.to('.copy__letter', { opacity: 0, duration: 0.05, ease: 'none', stagger: { each: 0.008, from: 'random' } })
    gsap.to('.copy__body, .copy__cta, .copy__eyebrow', {
      autoAlpha: 0,
      duration: 0.3,
      ease: 'none',
      onComplete: () => {
        leaving.value = false
      },
    })
  }, root.value)
}

watch(
  () => props.active,
  (on, was) => {
    if (on === was) return
    if (on) enter()
    else leave()
  },
)
watch(enabled, (on) => {
  if (!on) {
    stop()
    leaving.value = false
  }
})

// 첫 장은 프리로더가 걷힌 뒤 글자가 켜지는 연출로 시작합니다.
onMounted(() => {
  if (!props.active) return
  if (introDone.value) enter()
  else {
    const off = watch(introDone, (done) => {
      if (!done) return
      off()
      if (props.active) enter()
    })
  }
})

onBeforeUnmount(stop)
</script>

<template>
  <div ref="root" class="copy" :class="{ 'copy--active': active, 'copy--leaving': leaving }" :aria-hidden="active ? undefined : 'true'">
    <p class="copy__eyebrow"><span class="copy__mark" aria-hidden="true" />{{ t(`earth.chapters.${chapter}`) }}</p>
    <!-- 글자마다 나눈 제목은 읽기 도구가 띄어 읽으므로, 참고 사이트처럼 이름은 aria-label로 한 번에 줍니다 -->
    <component :is="first ? 'h1' : 'h2'" :id="headingId" class="copy__title" :aria-label="title">
      <span v-for="(words, index) in lines" :key="index" class="copy__line" aria-hidden="true">
        <template v-for="(word, wordIndex) in words" :key="wordIndex">
          <span class="copy__word"
            ><span v-for="(letter, letterIndex) in word" :key="letterIndex" class="copy__letter">{{ letter }}</span></span
          >{{ ' ' }}
        </template>
      </span>
    </component>
    <p class="copy__body">{{ t(`earth.${chapter}.body`) }}</p>
    <RouterLink v-if="link" :to="link" class="copy__cta" :tabindex="active ? undefined : -1">
      <span class="copy__icon" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>
      <ScrambleText :text="t(`earth.${chapter}.cta`)" />
    </RouterLink>
  </div>
</template>

<style scoped>
.copy {
  position: absolute;
  left: 50%;
  bottom: calc(var(--frame) + var(--bar) + 27 * var(--u));
  width: min(90%, 760 * var(--u));
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  visibility: hidden;
  pointer-events: none;
}

.copy--active,
.copy--leaving {
  visibility: visible;
}

.copy--active {
  pointer-events: auto;
}

/* 넓은 화면에서는 왼쪽 목차가 이름을 대신하므로 머리표는 좁은 화면에서만 보입니다 */
.copy__eyebrow {
  display: none;
  align-items: center;
  gap: 10px;
  margin: 0 0 calc(18 * var(--u));
  font: 400 calc(12 * var(--u)) / 0.9 var(--earth-sans);
  letter-spacing: 0.24em;
  text-transform: uppercase;
}

.copy__mark {
  width: 6px;
  height: 6px;
  background: currentcolor;
}

.copy__title {
  margin: 0 0 calc(24 * var(--u));
  color: var(--earth-ink);
  font: 700 calc(40 * var(--u)) / 1 var(--earth-sans);
  letter-spacing: 0.04em;
  text-transform: uppercase;
  word-break: keep-all;
}

.copy__line {
  display: block;
}

.copy__word {
  display: inline-block;
  white-space: nowrap;
}

.copy__letter {
  position: relative;
  display: inline-block;
}

.copy__body {
  max-width: calc(582 * var(--u));
  margin: 0 0 calc(28 * var(--u));
  color: var(--earth-ink);
  opacity: 0.86;
  font: 300 calc(16 * var(--u)) / 1.6 var(--earth-sans);
  letter-spacing: -0.02em;
  word-break: keep-all;
}

/* 오른쪽 위·왼쪽 아래 모서리를 깎은 단추. 테두리는 장식 층(::before)이 그립니다 */
.copy__cta {
  --bevel: calc(14 * var(--u));

  position: relative;
  isolation: isolate;
  display: inline-flex;
  align-items: center;
  gap: calc(10 * var(--u));
  padding: calc(20 * var(--u)) calc(28 * var(--u));
  color: var(--earth-ink);
  font: 700 calc(12 * var(--u)) / 1.2 var(--earth-sans);
  letter-spacing: 0.16em;
  text-decoration: none;
  text-transform: uppercase;
}

.copy__cta::before,
.copy__cta::after {
  content: '';
  position: absolute;
  z-index: -1;
  clip-path: polygon(0 0, calc(100% - var(--bevel)) 0, 100% var(--bevel), 100% 100%, var(--bevel) 100%, 0 calc(100% - var(--bevel)));
  transition: background-color 0.35s ease;
}

.copy__cta::before {
  inset: 0;
  background: rgb(213 224 255 / 16%);
}

.copy__cta::after {
  inset: 1px;
  background: rgb(13 26 54 / 72%);
  backdrop-filter: blur(6px);
}

.copy__cta:hover::before {
  background: rgb(213 224 255 / 40%);
}

.copy__cta:hover::after {
  background: rgb(36 56 102 / 78%);
}

/* 작은 네모 여섯 칸 중 세 칸이 ▸ 모양을 만들고, 호버하면 한 칸씩 밀려 움직입니다 */
.copy__icon {
  position: relative;
  width: 8px;
  height: 12px;
}

.copy__icon i {
  position: absolute;
  width: 4px;
  height: 4px;
  background: currentcolor;
  transition:
    transform 0.3s var(--ease-out),
    opacity 0.2s ease;
}

.copy__icon i:nth-child(1) {
  top: 0;
  left: 0;
}

.copy__icon i:nth-child(2) {
  top: 0;
  right: 0;
  opacity: 0;
}

.copy__icon i:nth-child(3) {
  top: 4px;
  left: 0;
  opacity: 0;
}

.copy__icon i:nth-child(4) {
  top: 4px;
  right: 0;
}

.copy__icon i:nth-child(5) {
  bottom: 0;
  left: 0;
}

.copy__icon i:nth-child(6) {
  bottom: 0;
  right: 0;
  opacity: 0;
}

.copy__cta:hover .copy__icon i:nth-child(1),
.copy__cta:hover .copy__icon i:nth-child(5) {
  transform: translateX(4px);
}

.copy__cta:hover .copy__icon i:nth-child(4) {
  transform: translateX(4px);
  opacity: 0;
}

.copy__cta:hover .copy__icon i:nth-child(3) {
  opacity: 1;
}

@media (width <= 767px) {
  .copy {
    left: calc(36 * var(--u));
    right: calc(36 * var(--u));
    width: auto;
    transform: none;
    align-items: flex-start;
    text-align: left;
  }

  .copy__eyebrow {
    display: inline-flex;
  }

  .copy__title {
    margin-bottom: calc(14 * var(--u));
    font-size: calc(32 * var(--u));
  }

  .copy__body {
    font-size: calc(14 * var(--u));
  }

  .copy__cta {
    font-size: calc(11 * var(--u));
  }
}
</style>
