<script setup lang="ts">
// 홈 첫 화면입니다. 큰 제목 "Beyond The Quasar"가 글자마다 올라오고(인트로), 스크롤하면 줄마다 다른 방향으로 흘러갑니다.
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { EASE, gsap, introDone, useMotionPreference } from '@/shared/motion'
import { QuasarField } from '@/widgets/quasar-field'

const { t } = useI18n()
const { enabled } = useMotionPreference()

// 구역 전체 요소
const root = useTemplateRef<HTMLElement>('root')
// 스크롤 진행률(0~1). 배경의 퀘이사 그림에 넘겨 함께 움직이게 합니다.
const progress = ref(0)
// 제목을 세 줄로 나눠 줄마다 따로 움직입니다.
const LINES = ['Beyond', 'The', 'Quasar']
// 이 컴포넌트의 GSAP 연출 묶음. revert() 한 번으로 모두 되돌릴 수 있습니다.
// (인트로를 "나중에" 덧붙여야 해서 공용 useGsapContext 대신 직접 관리합니다.)
let context: gsap.Context | undefined
// 인트로를 이미 틀었는지(두 번 틀지 않게)
let introPlayed = false

// 인트로: 프리로더가 끝난 뒤 글자가 아래에서 올라옵니다.
function playIntro(): void {
  if (introPlayed || !context) return
  introPlayed = true
  // context.add 안에서 만든 연출은 같은 묶음에 들어가, 나중에 함께 되돌려집니다.
  context.add(() => {
    gsap
      .timeline()
      // 글자를 제자리(yPercent 0)로. 글자마다 0.028초씩 늦게 출발합니다.
      .to('.hero__char', { yPercent: 0, duration: 1.1, ease: EASE.out, stagger: { each: 0.028 } })
      // 0.55초부터 아래 문구들이 차례로 나타납니다.
      .from('.hero__meta > *', { autoAlpha: 0, y: 16, duration: 0.8, ease: EASE.soft, stagger: 0.08 }, 0.55)
  })
}

// 연출을 (다시) 만듭니다. 모션 설정이 바뀔 때마다 불립니다.
function build(): void {
  // 전에 만든 것을 되돌리고 새 묶음을 시작합니다. 두 번째 인자는 선택자를 찾을 범위(이 구역 안)입니다.
  context?.revert()
  introPlayed = false
  context = gsap.context(() => {}, root.value ?? undefined)
  // 모션이 꺼져 있으면 아무 연출도 만들지 않습니다. 화면은 기본 CSS 그대로 완성된 상태입니다.
  if (!enabled.value) {
    progress.value = 0
    return
  }
  context.add(() => {
    // 인트로 전까지 글자를 가림막 아래로 내려 숨깁니다.
    gsap.set('.hero__char', { yPercent: 115 })
    gsap
      .timeline({
        // scrollTrigger: 이 타임라인을 시간 대신 스크롤 위치로 진행시킵니다.
        scrollTrigger: {
          trigger: root.value,
          // 구역의 위가 화면 위에 닿을 때 시작해, 구역의 아래가 화면 위를 지날 때 끝납니다.
          start: 'top top',
          end: 'bottom top',
          // scrub: 스크롤한 만큼만 진행(되감기도 됨)
          scrub: true,
          onUpdate: (self) => (progress.value = self.progress),
        },
      })
      // 세 줄이 서로 다른 방향·거리로 흘러갑니다(ease: 'none' → 스크롤과 정비례).
      .to('.hero__line--a', { xPercent: -14, ease: 'none' }, 0)
      .to('.hero__line--b', { xPercent: 30, ease: 'none' }, 0)
      .to('.hero__line--c', { xPercent: 12, ease: 'none' }, 0)
      // 제목 전체는 조금 빨리 위로 올라가고(시차 효과), 아래 문구는 사라집니다.
      .to('.hero__title', { yPercent: -24, ease: 'none' }, 0)
      .to('.hero__meta', { autoAlpha: 0, ease: 'none', duration: 0.4 }, 0)
  })
  // 프리로더가 이미 끝났다면(다른 화면에서 돌아온 경우 등) 바로 인트로를 틉니다.
  if (introDone.value) playIntro()
}

// 화면에 붙은 뒤에 만들어야 요소의 위치를 잴 수 있습니다.
onMounted(() => {
  watch(enabled, build, { immediate: true })
})
// 프리로더가 끝났다는 신호가 오면 인트로를 틉니다.
watch(introDone, (done) => {
  if (done && enabled.value) playIntro()
})
// 떠날 때 모든 연출(ScrollTrigger 포함)을 되돌립니다.
onBeforeUnmount(() => context?.revert())
</script>

<template>
  <section ref="root" class="hero scope-dark">
    <!-- 배경: WebGL로 그리는 퀘이사 -->
    <QuasarField :progress="progress" />
    <h1 class="hero__title display">
      <!-- 화면 낭독기는 이 한 줄만 읽습니다. 글자 단위로 쪼갠 아래 줄들은 숨깁니다(aria-hidden). -->
      <span class="sr-only">{{ LINES.join(' ') }}</span>
      <!-- 줄마다 a, b, c 클래스를 붙여 따로 움직입니다. -->
      <span v-for="(line, index) in LINES" :key="line" aria-hidden="true" class="hero__line" :class="`hero__line--${'abc'[index]}`">
        <!-- 글자열에 v-for를 쓰면 글자 하나씩 돕니다. -->
        <span v-for="(char, charIndex) in line" :key="charIndex" class="hero__char">{{ char }}</span>
      </span>
    </h1>
    <div class="hero__meta">
      <p class="hero__tagline">{{ t('home.tagline') }}</p>
      <p class="hero__target">{{ t('home.heroMeta') }}</p>
      <!-- 다음 구역으로 가는 진짜 링크(#stop-sky). 세로 막대는 장식입니다. -->
      <a href="#stop-sky" class="hero__scroll">
        <span>{{ t('home.scroll') }}</span>
        <span class="hero__scroll-bar" aria-hidden="true" />
      </a>
    </div>
  </section>
</template>

<style scoped>
/* 첫 화면: 머리글을 뺀 화면 높이를 채웁니다(100svh: 모바일 주소창을 뺀 "작은" 화면 높이). 제목은 위, 문구는 아래로 벌립니다. */
.hero {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: calc(100svh - var(--chrome-height));
  padding: var(--margin);
  overflow: hidden;
  background: #000;
  color: #fff;
}

/* 큰 제목: 화면 폭(16.2vw)과 높이(22svh) 중 작은 쪽에 맞춰 3~17rem 사이로 */
.hero__title {
  position: relative;
  margin: 0;
  font-size: clamp(3rem, min(16.2vw, 22svh), 17rem);
  color: #fff;
  will-change: transform;
}

/* 한 줄: overflow: hidden이 가림막 역할을 해, 글자가 아래에서 올라오는 것처럼 보입니다. */
.hero__line {
  display: block;
  overflow: hidden;
  padding-block: 0.02em;
  width: fit-content;
  will-change: transform;
}

/* 둘째 줄(The): 오른쪽으로 들여 쓰고 좁고 가는 글자로 */
.hero__line--b {
  margin-left: 16vw;
  font-stretch: 62%;
  font-weight: 300;
  letter-spacing: 0;
}

/* 글자 하나(transform을 받으려면 inline-block이어야 함) */
.hero__char {
  display: inline-block;
}

/* 아래 문구 묶음: 12칸 격자 */
.hero__meta {
  position: relative;
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  align-items: end;
  gap: 1rem var(--gutter);
  padding-top: 2rem;
}

/* 소개 문구(1~5번째 칸) */
.hero__tagline {
  grid-column: span 5;
  margin: 0;
  font-size: clamp(1.125rem, 1.7vw, 1.625rem);
  font-weight: 600;
  line-height: 1.3;
}

/* 보조 문구(7~10번째 칸) */
.hero__target {
  grid-column: 7 / span 4;
  margin: 0;
  font: 400 0.8125rem/1.5 var(--font-mono);
  color: #cfcfcf;
}

/* 스크롤 안내 링크(11~12번째 칸, 오른쪽 정렬) */
.hero__scroll {
  grid-column: 11 / span 2;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.5rem;
  min-height: 2.75rem;
  color: #fff;
  font: 500 0.8125rem var(--font-mono);
  text-decoration: none;
  text-align: right;
}

/* 세로 막대의 바탕(흐린 선) */
.hero__scroll-bar {
  position: relative;
  width: 1px;
  height: 3rem;
  overflow: hidden;
  background: rgb(255 255 255 / 30%);
}

/* 막대 위를 위에서 아래로 흘러내리는 흰 선 */
.hero__scroll-bar::after {
  content: '';
  position: absolute;
  inset: 0;
  background: #fff;
  animation: drip 1.8s var(--ease-out) infinite;
}

/* 흘러내리는 연출 */
@keyframes drip {
  from {
    transform: translateY(-100%);
  }

  to {
    transform: translateY(100%);
  }
}

/* 모션이 꺼져 있으면 흐르지 않습니다. */
[data-motion='off'] .hero__scroll-bar::after {
  animation: none;
}

/* 좁은 화면: 문구들을 한 칸씩 전체 폭으로 쌓고 왼쪽 정렬 */
@media (width <= 720px) {
  .hero__tagline,
  .hero__target {
    grid-column: 1 / -1;
  }

  .hero__scroll {
    grid-column: 1 / -1;
    align-items: flex-start;
    text-align: left;
  }
}
</style>
