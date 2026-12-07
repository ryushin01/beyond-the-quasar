<script setup lang="ts">
// 위성 카탈로그 화면입니다. 첫 화면(큰 제목·위성 도식·지구 가장자리) → 큰 숫자 요약 → 위성 탐색(타일 목록·분포도·3D 보기와 필터)으로 이어집니다.
import { symSharpArrowOutward } from '@quasar/extras/material-symbols-sharp'
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { SatelliteGlyph, StaleSnapshotNotice, useSatelliteCatalog, type Satellite } from '@/entities/satellite'
import { SatelliteFilterPanel, useFilterUrlSync } from '@/features/filter-satellites'
import { ROUTES } from '@/shared/config'
import { formatNumber, isOneOf } from '@/shared/lib'
import { EASE, gsap, useGsapContext, useMotionPreference, useSmoothScroll } from '@/shared/motion'
import { OrbitGlobe } from '@/widgets/orbit-globe'
import { OrbitScatter } from '@/widgets/orbit-scatter'
import { SatelliteGallery } from '@/widgets/satellite-gallery'

import { catalogStats } from '../lib/stats'

// 이 화면에서 부드러운 스크롤을 켭니다.
useSmoothScroll()

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { enabled } = useMotionPreference()
// 위성 목록과 받기 상태(받는 중·오류·다시 받기)
const { satellites, fetchedAt, staleDays, isPending, isError, refetch } = useSatelliteCatalog()

const root = useTemplateRef<HTMLElement>('root')
// 스냅샷 날짜(YYYY-MM-DD)
const snapshotDate = computed(() => fetchedAt.value?.toISOString().slice(0, 10) ?? '—')
// 제목을 낱말로 나눠 낱말마다 따로 올라오게 합니다(/\s+/: 공백이 여러 개여도 한 번에 나눔).
const titleWords = computed(() => t('catalog.title').split(/\s+/))
const stats = computed(() => catalogStats(satellites.value))

// 필터와 주소를 맞춥니다. 홈의 카드에서 ?category=…로 들어오면 그 분류만 고른 상태로 시작합니다.
useFilterUrlSync()

// 보기 방식: 타일 목록 / 궤도 분포도 / 3D 지구본. 주소의 ?view= 값으로 정합니다.
const VIEWS = ['plates', 'orbit', 'globe'] as const
type View = (typeof VIEWS)[number]
const VIEW_LABELS: Record<View, string> = { plates: 'catalog.viewPlates', orbit: 'catalog.viewOrbit', globe: 'catalog.viewGlobe' }
// 주소 값은 누구나 바꿀 수 있어 허용 목록으로만 받습니다. 목록 밖이면 기본(타일)입니다.
const isView = isOneOf(VIEWS)
const view = computed<View>(() => {
  const requested = route.query.view
  return isView(requested) ? requested : 'plates'
})
// 보기를 바꿉니다. 기본값(타일)은 주소에 쓰지 않아 주소를 짧게 유지합니다.
function setView(next: View): void {
  const { view: _view, ...query } = route.query
  void router.replace({ query: next === 'plates' ? query : { ...query, view: next } })
}
// 분포도에서 위성을 누르면 주소에 ?sat=을 붙여 상세를 엽니다(상세 대화상자는 SatelliteGallery가 주소를 보고 엶).
function openSatellite(satellite: Satellite): void {
  void router.replace({ query: { ...route.query, sat: String(satellite.noradId) } })
}

// 숫자가 0에서 올라가는 동안 보여 줄 값. null이면(연출 전·후, 모션 꺼짐) 최종 값을 그대로 보입니다.
const counted = ref<number[] | null>(null)
const shownStats = computed(() => stats.value.map((stat, index) => ({ ...stat, shown: counted.value?.[index] ?? stat.value })))

// 화면 연출. 위성 수가 바뀌면(데이터 도착) 다시 만들고, 만들기 전에는 숫자를 최종 값으로 되돌립니다.
useGsapContext(
  root,
  () => {
    // 제목 낱말이 아래에서 올라오고, 머리글·소개가 나타나고, 위성 도식이 날아듭니다.
    gsap.from('.catalog__title-line > span', { yPercent: 110, duration: 1.1, ease: EASE.out, stagger: 0.08 })
    gsap.from('.catalog__eyebrow, .catalog__lead', { autoAlpha: 0, y: 16, duration: 0.8, ease: EASE.soft, delay: 0.25, stagger: 0.08 })
    gsap.from('.catalog__sat', { autoAlpha: 0, x: 80, y: -40, duration: 1.6, ease: EASE.out, delay: 0.1 })
    // 스크롤해 지나간 제목은 회색으로 물러납니다(scrub: 스크롤한 만큼만 진행).
    gsap.to('.catalog__title', {
      color: '#68717d',
      ease: 'none',
      scrollTrigger: { trigger: '.catalog__hero', start: 'top top', end: 'bottom 30%', scrub: true },
    })
    // 지구 가장자리가 스크롤보다 조금 느리게 올라옵니다(시차 효과).
    gsap.to('.catalog__earth', {
      yPercent: -6,
      ease: 'none',
      scrollTrigger: { trigger: '.catalog__hero', start: 'top top', end: 'bottom top', scrub: true },
    })
    // 큰 숫자는 화면에 들어오면 0부터 셉니다. 아직 데이터가 없으면(모두 0) 하지 않습니다.
    const targets = stats.value.map((stat) => stat.value)
    if (targets.every((value) => value === 0)) return
    const state = targets.map(() => 0)
    counted.value = [...state]
    gsap.to(state, {
      // 배열도 GSAP으로 움직일 수 있습니다: { 0: 목표, 1: 목표, … } 꼴로 칸마다 목표를 줍니다.
      ...Object.fromEntries(targets.map((value, index) => [index, value])),
      duration: 1.6,
      ease: EASE.out,
      // once: 한 번만 재생
      scrollTrigger: { trigger: '.catalog__stats', start: 'top 85%', once: true },
      onUpdate: () => {
        counted.value = state.map((value) => Math.round(value))
      },
      onComplete: () => {
        counted.value = null
      },
    })
  },
  { watch: [() => satellites.value.length], before: () => (counted.value = null) },
)
</script>

<template>
  <div ref="root" class="catalog">
    <!-- ① 첫 화면 -->
    <section class="catalog__hero">
      <div class="catalog__earth" aria-hidden="true" />
      <SatelliteGlyph class="catalog__sat" mission="weather" :spin="enabled" aria-hidden="true" />
      <div class="catalog__intro">
        <p class="catalog__eyebrow">{{ t('catalog.eyebrow') }}</p>
        <h1 class="catalog__title">
          <!-- 낱말마다 "가림막(바깥 span) 안의 글자(안쪽 span)" 두 겹으로 감싸 아래에서 올라오는 연출을 만듭니다. -->
          <template v-for="(word, index) in titleWords" :key="index">
            <span class="catalog__title-line"
              ><span>{{ word }}</span></span
            >{{ ' ' }}
          </template>
        </h1>
        <div class="catalog__lead">
          <p>{{ t('catalog.lead') }}</p>
          <p class="catalog__stamp">{{ t('catalog.snapshot', { date: snapshotDate }) }}</p>
          <!-- 스냅샷이 오래됐을 때만 보이는 경고 -->
          <StaleSnapshotNotice v-if="staleDays" class="catalog__stale" :days="staleDays" />
        </div>
      </div>
    </section>

    <!-- ② 큰 숫자 요약 -->
    <section class="catalog__stats" :aria-label="t('catalog.statsLabel')">
      <p class="catalog__stats-label">{{ t('catalog.statsLabel') }}</p>
      <dl class="catalog__stats-list">
        <div v-for="(stat, index) in shownStats" :key="stat.key" class="catalog__stat" :class="{ 'catalog__stat--lead': index === 0 }">
          <dt>{{ t(stat.label) }}</dt>
          <dd>{{ formatNumber(stat.shown) }}</dd>
        </div>
      </dl>
    </section>

    <!-- ③ 탐색: 받는 중 → 오류(다시 시도) → 본문 -->
    <p v-if="isPending" role="status" class="catalog__state">{{ t('control.loading') }}</p>
    <div v-else-if="isError" role="alert" class="catalog__state">
      <p>{{ t('control.loadError') }}</p>
      <q-btn outline square no-caps :label="t('control.retry')" @click="refetch()" />
    </div>
    <div v-else class="catalog__body">
      <header class="catalog__step">
        <span class="catalog__step-no" aria-hidden="true">{{ t('catalog.step') }}</span>
        <h2 class="catalog__step-title">{{ t('catalog.stepTitle') }}</h2>
        <p class="catalog__step-lead">{{ t('catalog.stepLead') }}</p>
      </header>
      <div class="catalog__gallery">
        <!-- 갤러리는 늘 두고(결과 개수와 상세 대화상자를 맡음) 타일 목록만 보기 방식에 따라 숨깁니다. -->
        <SatelliteGallery :satellites="satellites" :hide-list="view !== 'plates'" />
        <OrbitScatter v-if="view === 'orbit'" :satellites="satellites" @open="openSatellite" />
        <OrbitGlobe v-else-if="view === 'globe'" :satellites="satellites" />
      </div>
      <!-- 필터 패널(넓은 화면에서는 오른쪽에 붙어 따라옴) -->
      <aside class="catalog__side" :aria-label="t('catalog.filters')">
        <SatelliteFilterPanel :satellites="satellites" variant="tiles" />
      </aside>

      <!-- 아래에 붙어 따라오는 막대: 보기 전환 단추와 관제 화면으로 가는 링크 -->
      <div class="catalog__bar">
        <div class="catalog__views" role="group" :aria-label="t('catalog.view')">
          <span class="catalog__views-label" aria-hidden="true">{{ t('catalog.view') }}</span>
          <button
            v-for="option in VIEWS"
            :key="option"
            type="button"
            class="catalog__view"
            :aria-pressed="view === option"
            @click="setView(option)"
          >
            <span class="catalog__view-fill" aria-hidden="true" />
            <span class="catalog__view-text">{{ t(VIEW_LABELS[option]) }}</span>
          </button>
          <!-- 장식용 빈 칸 8개 -->
          <span v-for="n in 8" :key="n" class="catalog__view-tick" aria-hidden="true" />
        </div>
        <RouterLink :to="ROUTES.control" class="catalog__cta">
          <span>{{ t('catalog.cta') }}</span>
          <span class="catalog__cta-box" aria-hidden="true"><q-icon :name="symSharpArrowOutward" size="1rem" /></span>
        </RouterLink>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 화면 전체: 검은 바탕·큰 대문자 제목·파란 선 도식·회색 보조 글자(참고: EnduroSat Space Service).
   이 화면 전용 글꼴과 색을 CSS 변수로 정해 자식 컴포넌트(타일·필터)도 함께 씁니다.
   margin-top을 머리글 높이만큼 당겨 첫 화면이 머리글 뒤까지 이어지게 합니다. */
.catalog {
  --catalog-sans: 'Hanken Grotesk', 'A2Z', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif;
  --catalog-blue: #00a1ff;
  --catalog-gray: #68717d;
  --catalog-silver: #a7b2bf;

  position: relative;
  margin-top: calc(-1 * var(--chrome-height));
  padding-bottom: clamp(4rem, 8vw, 7rem);
  background: #000;
  color: #fff;
  font-family: var(--catalog-sans);
}

/* ---------- ① 첫 화면 ----------
   화면 높이의 92%를 채웁니다. */
.catalog__hero {
  position: relative;
  min-height: max(40rem, 92svh);
  padding: calc(var(--chrome-height) + clamp(3rem, 10vh, 7.5rem)) var(--margin) 0;
  overflow: hidden;
}

/* 화면 아래에 걸친 지구의 가장자리: 화면보다 큰 원(190vw)의 윗부분만 보이고, 그림자 세 겹으로 테두리에 빛이 번집니다. */
.catalog__earth {
  position: absolute;
  left: 50%;
  top: 72%;
  width: 190vw;
  aspect-ratio: 1;
  transform: translateX(-50%);
  border-radius: 50%;
  background: radial-gradient(circle at 50% 2%, #222a35 0%, #0c0f14 18%, #030405 42%);
  box-shadow:
    0 -1px 0 rgb(186 210 255 / 45%),
    0 -18px 60px -18px rgb(120 160 230 / 45%),
    0 -90px 160px -60px rgb(60 100 200 / 30%);
  pointer-events: none;
}

/* 위성 선 도식(오른쪽 위, 기울임, 파란 빛) */
.catalog__sat {
  position: absolute;
  top: calc(var(--chrome-height) + 5rem);
  right: 5vw;
  width: min(48vw, 46rem);
  height: auto;
  color: #2f7bff;
  transform: rotate(-32deg);
  filter: drop-shadow(0 0 10px rgb(0 120 255 / 55%));
  pointer-events: none;
}

/* 제목 묶음 */
.catalog__intro {
  position: relative;
  max-width: 44rem;
}

/* 제목 위의 파란 작은 글자 */
.catalog__eyebrow {
  margin: 0 0 1rem;
  color: var(--catalog-blue);
  font: 600 clamp(0.875rem, 1.32vw, 1.1875rem) / 1 var(--catalog-sans);
  letter-spacing: -0.035em;
  text-transform: uppercase;
}

/* 큰 대문자 제목(줄 간격 0.82로 빽빽하게) */
.catalog__title {
  margin: 0;
  color: #fff;
  font: 600 clamp(3.25rem, 6.6vw, 6rem) / 0.82 var(--catalog-sans);
  letter-spacing: -0.03em;
  text-transform: uppercase;
}

/* 낱말 가림막 */
.catalog__title-line {
  display: block;
  overflow: hidden;
  padding-bottom: 0.06em;
}

/* 움직이는 낱말 */
.catalog__title-line > span {
  display: inline-block;
}

/* 소개 글 */
.catalog__lead {
  max-width: 30rem;
  margin-top: 2rem;
  color: var(--catalog-silver);
  font: 500 1.0625rem/1.45 var(--catalog-sans);
  letter-spacing: -0.01em;
}

/* 문단 기본 여백 지우기 */
.catalog__lead p {
  margin: 0;
}

/* 스냅샷 날짜. 바로 위 규칙(.catalog__lead p)보다 우선하도록 !important를 씁니다. */
.catalog__stamp {
  margin-top: 0.75rem !important;
  color: var(--catalog-gray);
  font: 600 0.75rem/1 var(--catalog-sans);
  text-transform: uppercase;
}

/* 오래된 스냅샷 경고 위 간격 */
.catalog__stale {
  margin-top: 0.75rem;
}

/* ---------- ② 큰 숫자 ----------
   이름(왼쪽 1) : 숫자들(오른쪽 3) 비율의 격자 */
.catalog__stats {
  position: relative;
  display: grid;
  grid-template-columns: minmax(10rem, 1fr) minmax(0, 3fr);
  align-items: end;
  gap: 2rem var(--gutter);
  padding: clamp(3rem, 8vw, 6rem) var(--margin);
}

/* 구역 이름 */
.catalog__stats-label {
  margin: 0;
  font: 500 1.125rem/1.25 var(--catalog-sans);
  text-transform: uppercase;
}

/* 숫자들을 오른쪽으로 붙여 늘어놓습니다. */
.catalog__stats-list {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 1.5rem clamp(2rem, 5vw, 4.5rem);
  margin: 0;
}

/* 숫자 하나: HTML 순서는 이름(dt) → 값(dd)이지만 column-reverse로 값을 위에 보입니다. */
.catalog__stat {
  display: flex;
  flex-direction: column-reverse;
  align-items: flex-start;
  gap: 0.75rem;
}

/* 큰 숫자(회색, 같은 폭 숫자) */
.catalog__stat dd {
  margin: 0;
  color: var(--catalog-gray);
  font: 600 clamp(3rem, 5.6vw, 5rem) / 0.8 var(--catalog-sans);
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
}

/* 첫 숫자(위성 수)는 더 크고 흰색 */
.catalog__stat--lead dd {
  color: #fff;
  font-size: clamp(3.75rem, 7.5vw, 6.75rem);
  letter-spacing: -0.06em;
}

/* 숫자 이름 */
.catalog__stat dt {
  color: var(--catalog-gray);
  font: 400 0.875rem/1 var(--catalog-sans);
  text-transform: uppercase;
}

/* 첫 숫자의 이름은 흰색 */
.catalog__stat--lead dt {
  color: #fff;
}

/* 받는 중·오류 안내 */
.catalog__state {
  padding: 0 var(--margin);
}

/* ---------- ③ 탐색 ----------
   좁은 화면: 한 칸 */
.catalog__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 2rem var(--gutter);
  padding: 0 var(--margin);
}

/* 탐색 제목 묶음 */
.catalog__step {
  display: grid;
  gap: 0.75rem;
}

/* 단계 번호 */
.catalog__step-no {
  color: var(--catalog-gray);
  font: 600 1.1875rem/1 var(--catalog-sans);
  letter-spacing: -0.035em;
}

/* 탐색 제목 */
.catalog__step-title {
  margin: 0;
  font: 600 clamp(3rem, 6.6vw, 6rem) / 0.8 var(--catalog-sans);
  letter-spacing: -0.03em;
  text-transform: uppercase;
}

/* 탐색 설명 */
.catalog__step-lead {
  margin: 0;
  color: var(--catalog-gray);
  font: 600 1.1875rem/1 var(--catalog-sans);
  letter-spacing: -0.035em;
  text-transform: uppercase;
}

/* 필터 패널 상자 */
.catalog__side {
  padding: 1.25rem;
  background: rgb(11 12 14 / 92%);
  border: 1px solid #1d2026;
}

/* ---------- 아래 막대 ----------
   화면 아래에 붙어 따라옵니다(sticky). 아래로 지나가는 타일 글자가 막대와 겹쳐 읽히지 않게 검은 그라디언트로 받칩니다.
   막대 자체는 마우스 조작을 통과시키고(pointer-events: none) 안의 단추·링크만 받습니다. */
.catalog__bar {
  position: sticky;
  bottom: 0;
  z-index: 5;
  padding: 2.5rem 0 1.25rem;
  background: linear-gradient(to top, #000 55%, transparent);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  pointer-events: none;
}

/* 보기 전환 단추 묶음 */
.catalog__views {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 3px;
  background: rgb(0 0 0 / 75%);
  backdrop-filter: blur(8px);
  pointer-events: auto;
}

/* 묶음 이름 */
.catalog__views-label {
  padding: 0 0.75rem 0 0.5rem;
  color: #fff;
  font: 600 0.625rem/1 var(--catalog-sans);
  text-transform: uppercase;
}

/* 보기 단추 */
.catalog__view {
  position: relative;
  min-width: clamp(6.5rem, 10.5vw, 9.75rem);
  height: 2rem;
  padding: 0 0.875rem;
  overflow: hidden;
  border: 0;
  background: #2b2f36;
  color: #fff;
  font: 600 0.8125rem/1 var(--catalog-sans);
  text-align: left;
  text-transform: uppercase;
  cursor: pointer;
}

/* 채움 층: 고른 단추는 왼쪽에서 파랗게 차오릅니다. */
.catalog__view-fill {
  position: absolute;
  inset: 0;
  background: var(--catalog-blue);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.7s cubic-bezier(0.65, 0, 0.35, 1);
}

/* 호버하면 살짝(8%) 차오릅니다. */
.catalog__view:hover .catalog__view-fill {
  transform: scaleX(0.08);
}

/* 고른 단추는 끝까지 */
.catalog__view[aria-pressed='true'] .catalog__view-fill {
  transform: scaleX(1);
}

/* 단추 글자(채움 층 위에) */
.catalog__view-text {
  position: relative;
  transition: color 0.4s ease 0.15s;
}

/* 고른 단추의 글자는 검게 */
.catalog__view[aria-pressed='true'] .catalog__view-text {
  color: #000;
}

/* 장식용 빈 칸 */
.catalog__view-tick {
  width: 2rem;
  height: 2rem;
  background: #1b1e23;
}

/* 관제 화면으로 가는 링크 */
.catalog__cta {
  display: inline-flex;
  align-items: center;
  gap: 0.875rem;
  margin-right: 5rem;
  color: var(--catalog-gray);
  font: 600 1.125rem/1 var(--catalog-sans);
  letter-spacing: 0.04em;
  text-decoration: none;
  text-transform: uppercase;
  pointer-events: auto;
  transition: color 0.3s ease;
}

/* 화살표 상자 */
.catalog__cta-box {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  background: var(--catalog-gray);
  color: #000;
  transition: background-color 0.3s ease;
}

/* 호버하면 흰색 */
.catalog__cta:hover {
  color: #fff;
}

/* 호버하면 상자가 파랗게 */
.catalog__cta:hover .catalog__cta-box {
  background: var(--catalog-blue);
}

/* 넓은 화면: 목록(왼쪽)과 필터(오른쪽 19.5rem) 두 칸. 제목은 두 칸을 모두 차지하고,
   막대는 목록 칸 아래에만 붙어 필터를 가리지 않습니다. 필터는 화면에 붙어 따라오며 넘치면 안에서 스크롤합니다. */
@media (width >= 1000px) {
  .catalog__body {
    grid-template-columns: minmax(0, 1fr) 19.5rem;
    align-items: start;
  }

  .catalog__step {
    grid-column: 1 / -1;
  }

  .catalog__bar {
    grid-column: 1;
  }

  .catalog__cta {
    margin-right: 0;
  }

  .catalog__side {
    position: sticky;
    top: calc(var(--chrome-height) + 1rem);
    max-height: calc(100dvh - var(--chrome-height) - 6rem);
    overflow-y: auto;
  }
}

/* 좁은 화면: order로 순서를 바꿔 제목 → 필터 → 목록 순으로 보입니다. */
@media (width <= 999px) {
  .catalog__side {
    order: -1;
  }

  .catalog__step {
    order: -2;
  }
}

/* 더 좁은 화면: 큰 위성 도식을 위에 두고 제목을 아래로 내립니다. 숫자는 한 칸으로, 보기 단추는 폭을 나눠 갖고,
   링크는 글자를 화면에서만 숨겨 화살표 상자만 남깁니다. */
@media (width <= 760px) {
  .catalog__hero {
    padding-top: calc(var(--chrome-height) + 30svh);
  }

  .catalog__sat {
    top: calc(var(--chrome-height) + 1.5rem);
    right: -18vw;
    width: 112vw;
  }

  .catalog__stats {
    grid-template-columns: minmax(0, 1fr);
  }

  .catalog__stats-list {
    justify-content: flex-start;
  }

  .catalog__view {
    min-width: 0;
    flex: 1;
    padding: 0 0.5rem;
    font-size: 0.6875rem;
  }

  .catalog__views {
    flex: 1;
  }

  .catalog__views-label,
  .catalog__view-tick {
    display: none;
  }

  .catalog__cta {
    margin-right: 0;
  }

  .catalog__cta > span:first-child {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
}
</style>
