<script setup lang="ts">
// 장 하나의 글(제목·본문·이동 단추)입니다. 그 장이 활성일 때 글자가 제각기 깜박이며 켜지고, 떠날 때 무작위 순서로 꺼집니다.
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { EASE, gsap, introDone, useMotionPreference } from '@/shared/motion'
import { ScrambleText } from '@/shared/ui'

import { CHAPTER_LINKS, type Chapter, sectionId, splitWords } from '../lib/chapters'

// chapter: 어느 장인지, active: 지금 보이는 장인지, first: 첫 장인지(첫 장만 h1, 나머지는 h2)
const { chapter, active, first } = defineProps<{ chapter: Chapter; active: boolean; first?: boolean }>()

const { t } = useI18n()
const { enabled } = useMotionPreference()
const root = useTemplateRef<HTMLElement>('root')
// 떠나는 연출이 끝날 때까지는 계속 보이게 두는 깃발
const leaving = ref(false)

// 제목 두 줄을 낱말·글자로 나눈 것
const lines = computed(() => [splitWords(t(`earth.${chapter}.titleA`)), splitWords(t(`earth.${chapter}.titleB`))])
// 이 장의 이동 단추 목적지(없을 수 있음)
const link = computed(() => CHAPTER_LINKS[chapter])
// 화면 낭독기에 한 번에 읽어 줄 제목 전체
const title = computed(() => `${t(`earth.${chapter}.titleA`)} ${t(`earth.${chapter}.titleB`)}`)
// 제목 요소의 id(구역이 aria-labelledby로 가리킴)
const headingId = computed(() => `${sectionId(chapter)}-title`)

// 진행 중인 연출 묶음
let context: gsap.Context | undefined

// 연출을 멈추고 GSAP이 넣은 스타일을 되돌립니다.
function stop(): void {
  context?.revert()
  context = undefined
}

// 들어오는 연출: 글자가 제각기 깜박이며 켜지고, 본문은 아래에서 떠오릅니다.
function enter(): void {
  stop()
  leaving.value = false
  if (!enabled.value || !root.value) return
  context = gsap.context(() => {
    gsap.fromTo(
      '.copy__letter',
      { opacity: 0 },
      // keyframes: 투명도를 0 → 1 → 0.2 → 1로 바꿔 형광등이 켜지듯 깜박입니다. from: 'random'으로 글자 순서를 섞습니다.
      { keyframes: { opacity: [0, 1, 0.2, 1] }, duration: 0.24, ease: 'none', stagger: { each: 0.028, from: 'random' }, delay: 0.55 },
    )
    gsap.fromTo('.copy__body', { y: 30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 1, ease: EASE.out, delay: 0.85 })
    gsap.fromTo('.copy__cta, .copy__eyebrow', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, ease: 'none', delay: 1.05 })
  }, root.value)
}

// 떠나는 연출: 글자가 무작위 순서로 꺼지며 다음 장에 자리를 내줍니다.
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
      // 다 꺼진 뒤에야 숨깁니다.
      onComplete: () => {
        leaving.value = false
      },
    })
  }, root.value)
}

// 활성 여부가 바뀌면 들어오거나 떠납니다. 구조 분해한 prop은 () => active처럼 함수로 감싸 감시합니다.
watch(
  () => active,
  (on, was) => {
    if (on === was) return
    if (on) enter()
    else leave()
  },
)
// 모션을 끄면 진행 중인 연출을 되돌려 완성된 글을 보여 줍니다.
watch(enabled, (on) => {
  if (!on) {
    stop()
    leaving.value = false
  }
})

// 처음부터 활성인 장(첫 장)은 프리로더가 걷힌 뒤에 글자가 켜지는 연출로 시작합니다.
onMounted(() => {
  if (!active) return
  if (introDone.value) enter()
  else {
    // watch는 "감시를 멈추는 함수"를 돌려줍니다. 한 번 쓰고 나면 불러서 멈춥니다.
    const off = watch(introDone, (done) => {
      if (!done) return
      off()
      if (active) enter()
    })
  }
})

onBeforeUnmount(stop)
</script>

<template>
  <div ref="root" class="copy" :class="{ 'copy--active': active, 'copy--leaving': leaving }" :aria-hidden="active ? undefined : 'true'">
    <!-- 활성이 아닌 장은 낭독기에서도 숨깁니다(위 aria-hidden). 머리표의 네모는 장식입니다. -->
    <p class="copy__eyebrow"><span class="copy__mark" aria-hidden="true" />{{ t(`earth.chapters.${chapter}`) }}</p>
    <!-- 글자마다 나눈 제목은 낭독기가 한 글자씩 띄어 읽으므로, 이름은 aria-label로 한 번에 주고 쪼갠 글자들은 숨깁니다.
         첫 장만 h1이고 나머지는 h2입니다(<component :is>로 태그를 고름). -->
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
    <!-- 활성이 아닌 장의 링크는 탭 순서에서 뺍니다(tabindex -1). 보이지 않는 링크에 초점이 가지 않게 하려는 것입니다. -->
    <RouterLink v-if="link" :to="link" class="copy__cta" :tabindex="active ? undefined : -1">
      <span class="copy__icon" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>
      <ScrambleText :text="t(`earth.${chapter}.cta`)" />
    </RouterLink>
  </div>
</template>

<style scoped>
/* 글 묶음: 화면 아래쪽 가운데에 놓습니다. 크기는 모두 --u(화면 폭 1920px 기준 1px)의 배수라 화면 폭에 비례해 줄어듭니다. 평소에는 숨깁니다. */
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

/* 활성이거나 떠나는 중일 때만 보입니다. */
.copy--active,
.copy--leaving {
  visibility: visible;
}

/* 활성일 때만 누를 수 있습니다. */
.copy--active {
  pointer-events: auto;
}

/* 머리표(장 이름): 넓은 화면에서는 왼쪽 목차가 대신하므로 좁은 화면에서만 보입니다. */
.copy__eyebrow {
  display: none;
  align-items: center;
  gap: 10px;
  margin: 0 0 calc(18 * var(--u));
  font: 400 calc(12 * var(--u)) / 0.9 var(--earth-sans);
  letter-spacing: 0.24em;
  text-transform: uppercase;
}

/* 머리표 앞의 작은 네모 */
.copy__mark {
  width: 6px;
  height: 6px;
  background: currentcolor;
}

/* 제목. word-break: keep-all → 한글을 낱말 단위로 줄바꿈합니다. */
.copy__title {
  margin: 0 0 calc(24 * var(--u));
  color: var(--earth-ink);
  font: 700 calc(40 * var(--u)) / 1 var(--earth-sans);
  letter-spacing: 0.04em;
  text-transform: uppercase;
  word-break: keep-all;
}

/* 제목 한 줄 */
.copy__line {
  display: block;
}

/* 낱말: 안에서 줄이 바뀌지 않게 묶습니다. */
.copy__word {
  display: inline-block;
  white-space: nowrap;
}

/* 글자 하나 */
.copy__letter {
  position: relative;
  display: inline-block;
}

/* 본문 */
.copy__body {
  max-width: calc(582 * var(--u));
  margin: 0 0 calc(28 * var(--u));
  color: var(--earth-ink);
  opacity: 0.86;
  font: 300 calc(16 * var(--u)) / 1.6 var(--earth-sans);
  letter-spacing: -0.02em;
  word-break: keep-all;
}

/* 이동 단추: 오른쪽 위·왼쪽 아래 모서리를 깎은 모양. 테두리와 바탕은 아래 두 장식 층이 그립니다. */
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

/* 두 장식 층이 함께 쓰는 깎인 모양(clip-path) */
.copy__cta::before,
.copy__cta::after {
  content: '';
  position: absolute;
  z-index: -1;
  clip-path: polygon(0 0, calc(100% - var(--bevel)) 0, 100% var(--bevel), 100% 100%, var(--bevel) 100%, 0 calc(100% - var(--bevel)));
  transition: background-color 0.35s ease;
}

/* 바깥 층: 테두리 색 */
.copy__cta::before {
  inset: 0;
  background: rgb(213 224 255 / 16%);
}

/* 안쪽 층(1px 안으로): 바탕. 두 층의 차이가 1px 테두리로 보입니다. */
.copy__cta::after {
  inset: 1px;
  background: rgb(13 26 54 / 72%);
  backdrop-filter: blur(6px);
}

/* 호버: 테두리를 밝게 */
.copy__cta:hover::before {
  background: rgb(213 224 255 / 40%);
}

/* 호버: 바탕을 밝게 */
.copy__cta:hover::after {
  background: rgb(36 56 102 / 78%);
}

/* 아이콘: 작은 네모 여섯 칸(2 × 3) 중 세 칸이 ▸ 모양을 만듭니다. */
.copy__icon {
  position: relative;
  width: 8px;
  height: 12px;
}

/* 네모 한 칸 */
.copy__icon i {
  position: absolute;
  width: 4px;
  height: 4px;
  background: currentcolor;
  transition:
    transform 0.3s var(--ease-out),
    opacity 0.2s ease;
}

/* 칸마다의 자리와 처음 보임 여부(1·4·5번이 보여 ▸ 모양) */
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

/* 호버하면 칸들이 한 칸씩 밀리고 바뀌어 화살표가 움직이는 것처럼 보입니다. */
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

/* 좁은 화면: 왼쪽 정렬로 바꾸고 글자를 줄이며 머리표를 보입니다. */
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
