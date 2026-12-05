<script setup lang="ts">
import { symSharpArrowOutward } from '@quasar/extras/material-symbols-sharp'
import { computed, ref } from 'vue'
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

useSmoothScroll()

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { enabled } = useMotionPreference()
const { satellites, fetchedAt, staleDays, isPending, isError, refetch } = useSatelliteCatalog()

const root = ref<HTMLElement>()
const snapshotDate = computed(() => fetchedAt.value?.toISOString().slice(0, 10) ?? '—')
const titleWords = computed(() => t('catalog.title').split(/\s+/))
const stats = computed(() => catalogStats(satellites.value))

// 홈의 플레이트에서 `?category=`로 들어오면 그 분류만 고른 상태로 시작합니다.
useFilterUrlSync()

// 주소의 보기 값은 허용 목록으로만 받습니다. 플레이트가 기본이라 주소에 쓰지 않습니다.
const VIEWS = ['plates', 'orbit', 'globe'] as const
type View = (typeof VIEWS)[number]
const VIEW_LABELS: Record<View, string> = { plates: 'catalog.viewPlates', orbit: 'catalog.viewOrbit', globe: 'catalog.viewGlobe' }
const isView = isOneOf(VIEWS)
const view = computed<View>(() => {
  const requested = route.query.view
  return isView(requested) ? requested : 'plates'
})
function setView(next: View): void {
  const { view: _view, ...query } = route.query
  void router.replace({ query: next === 'plates' ? query : { ...query, view: next } })
}
function openSatellite(satellite: Satellite): void {
  void router.replace({ query: { ...route.query, sat: String(satellite.noradId) } })
}

/** 숫자가 0에서 올라가는 동안 보여 줄 값. 모션이 꺼져 있으면 바로 최종 값입니다. */
const counted = ref<number[] | null>(null)
const shownStats = computed(() => stats.value.map((stat, index) => ({ ...stat, shown: counted.value?.[index] ?? stat.value })))

useGsapContext(
  root,
  () => {
    gsap.from('.catalog__title-line > span', { yPercent: 110, duration: 1.1, ease: EASE.out, stagger: 0.08 })
    gsap.from('.catalog__eyebrow, .catalog__lead', { autoAlpha: 0, y: 16, duration: 0.8, ease: EASE.soft, delay: 0.25, stagger: 0.08 })
    gsap.from('.catalog__sat', { autoAlpha: 0, x: 80, y: -40, duration: 1.6, ease: EASE.out, delay: 0.1 })
    // 참고 사이트처럼 지나간 제목은 회색으로 물러납니다.
    gsap.to('.catalog__title', {
      color: '#68717d',
      ease: 'none',
      scrollTrigger: { trigger: '.catalog__hero', start: 'top top', end: 'bottom 30%', scrub: true },
    })
    gsap.to('.catalog__earth', {
      yPercent: -6,
      ease: 'none',
      scrollTrigger: { trigger: '.catalog__hero', start: 'top top', end: 'bottom top', scrub: true },
    })
    // 숫자는 화면에 들어오면 0부터 셉니다.
    const targets = stats.value.map((stat) => stat.value)
    if (targets.every((value) => value === 0)) return
    const state = targets.map(() => 0)
    counted.value = [...state]
    gsap.to(state, {
      ...Object.fromEntries(targets.map((value, index) => [index, value])),
      duration: 1.6,
      ease: EASE.out,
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
    <section class="catalog__hero">
      <div class="catalog__earth" aria-hidden="true" />
      <SatelliteGlyph class="catalog__sat" mission="weather" :spin="enabled" aria-hidden="true" />
      <div class="catalog__intro">
        <p class="catalog__eyebrow">{{ t('catalog.eyebrow') }}</p>
        <h1 class="catalog__title">
          <template v-for="(word, index) in titleWords" :key="index">
            <span class="catalog__title-line"
              ><span>{{ word }}</span></span
            >{{ ' ' }}
          </template>
        </h1>
        <div class="catalog__lead">
          <p>{{ t('catalog.lead') }}</p>
          <p class="catalog__stamp">{{ t('catalog.snapshot', { date: snapshotDate }) }}</p>
          <StaleSnapshotNotice v-if="staleDays" class="catalog__stale" :days="staleDays" />
        </div>
      </div>
    </section>

    <section class="catalog__stats" :aria-label="t('catalog.statsLabel')">
      <p class="catalog__stats-label">{{ t('catalog.statsLabel') }}</p>
      <dl class="catalog__stats-list">
        <div v-for="(stat, index) in shownStats" :key="stat.key" class="catalog__stat" :class="{ 'catalog__stat--lead': index === 0 }">
          <dt>{{ t(stat.label) }}</dt>
          <dd>{{ formatNumber(stat.shown) }}</dd>
        </div>
      </dl>
    </section>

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
        <SatelliteGallery :satellites="satellites" :hide-list="view !== 'plates'" />
        <OrbitScatter v-if="view === 'orbit'" :satellites="satellites" @open="openSatellite" />
        <OrbitGlobe v-else-if="view === 'globe'" :satellites="satellites" />
      </div>
      <aside class="catalog__side" :aria-label="t('catalog.filters')">
        <SatelliteFilterPanel :satellites="satellites" variant="tiles" />
      </aside>

      <!-- 참고 사이트 아래쪽의 단계 막대(DESIGN · AIT · LAUNCH · OPS)를 보기 전환으로 씁니다 -->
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
/* EnduroSat Space Service의 검은 바탕·큰 대문자 제목·파란 선 도식·회색 보조 글자 */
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

/* ---------- 첫 화면 ---------- */
.catalog__hero {
  position: relative;
  min-height: max(40rem, 92svh);
  padding: calc(var(--chrome-height) + clamp(3rem, 10vh, 7.5rem)) var(--margin) 0;
  overflow: hidden;
}

/* 화면 아래에 걸친 지구의 가장자리(빛이 번지는 테두리) */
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

.catalog__intro {
  position: relative;
  max-width: 44rem;
}

.catalog__eyebrow {
  margin: 0 0 1rem;
  color: var(--catalog-blue);
  font: 600 clamp(0.875rem, 1.32vw, 1.1875rem) / 1 var(--catalog-sans);
  letter-spacing: -0.035em;
  text-transform: uppercase;
}

.catalog__title {
  margin: 0;
  color: #fff;
  font: 600 clamp(3.25rem, 6.6vw, 6rem) / 0.82 var(--catalog-sans);
  letter-spacing: -0.03em;
  text-transform: uppercase;
}

.catalog__title-line {
  display: block;
  overflow: hidden;
  padding-bottom: 0.06em;
}

.catalog__title-line > span {
  display: inline-block;
}

.catalog__lead {
  max-width: 30rem;
  margin-top: 2rem;
  color: var(--catalog-silver);
  font: 500 1.0625rem/1.45 var(--catalog-sans);
  letter-spacing: -0.01em;
}

.catalog__lead p {
  margin: 0;
}

.catalog__stamp {
  margin-top: 0.75rem !important;
  color: var(--catalog-gray);
  font: 600 0.75rem/1 var(--catalog-sans);
  text-transform: uppercase;
}

.catalog__stale {
  margin-top: 0.75rem;
}

/* ---------- 숫자(참고 사이트의 SIGNIFICANT FLIGHT HERITAGE) ---------- */
.catalog__stats {
  position: relative;
  display: grid;
  grid-template-columns: minmax(10rem, 1fr) minmax(0, 3fr);
  align-items: end;
  gap: 2rem var(--gutter);
  padding: clamp(3rem, 8vw, 6rem) var(--margin);
}

.catalog__stats-label {
  margin: 0;
  font: 500 1.125rem/1.25 var(--catalog-sans);
  text-transform: uppercase;
}

.catalog__stats-list {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 1.5rem clamp(2rem, 5vw, 4.5rem);
  margin: 0;
}

.catalog__stat {
  display: flex;
  flex-direction: column-reverse;
  align-items: flex-start;
  gap: 0.75rem;
}

.catalog__stat dd {
  margin: 0;
  color: var(--catalog-gray);
  font: 600 clamp(3rem, 5.6vw, 5rem) / 0.8 var(--catalog-sans);
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
}

.catalog__stat--lead dd {
  color: #fff;
  font-size: clamp(3.75rem, 7.5vw, 6.75rem);
  letter-spacing: -0.06em;
}

.catalog__stat dt {
  color: var(--catalog-gray);
  font: 400 0.875rem/1 var(--catalog-sans);
  text-transform: uppercase;
}

.catalog__stat--lead dt {
  color: #fff;
}

.catalog__state {
  padding: 0 var(--margin);
}

/* ---------- 탐색 ---------- */
.catalog__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 2rem var(--gutter);
  padding: 0 var(--margin);
}

.catalog__step {
  display: grid;
  gap: 0.75rem;
}

.catalog__step-no {
  color: var(--catalog-gray);
  font: 600 1.1875rem/1 var(--catalog-sans);
  letter-spacing: -0.035em;
}

.catalog__step-title {
  margin: 0;
  font: 600 clamp(3rem, 6.6vw, 6rem) / 0.8 var(--catalog-sans);
  letter-spacing: -0.03em;
  text-transform: uppercase;
}

.catalog__step-lead {
  margin: 0;
  color: var(--catalog-gray);
  font: 600 1.1875rem/1 var(--catalog-sans);
  letter-spacing: -0.035em;
  text-transform: uppercase;
}

.catalog__side {
  padding: 1.25rem;
  background: rgb(11 12 14 / 92%);
  border: 1px solid #1d2026;
}

/* ---------- 아래 단계 막대와 이동 단추 ---------- */
.catalog__bar {
  position: sticky;
  bottom: 0;
  z-index: 5;
  padding: 2.5rem 0 1.25rem;

  /* 아래로 지나가는 타일 글자가 막대·단추와 겹쳐 읽히지 않게 검게 받칩니다 */
  background: linear-gradient(to top, #000 55%, transparent);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  pointer-events: none;
}

.catalog__views {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 3px;
  background: rgb(0 0 0 / 75%);
  backdrop-filter: blur(8px);
  pointer-events: auto;
}

.catalog__views-label {
  padding: 0 0.75rem 0 0.5rem;
  color: #fff;
  font: 600 0.625rem/1 var(--catalog-sans);
  text-transform: uppercase;
}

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

/* 고른 칸은 왼쪽에서 파랗게 차오르고 글자가 검게 바뀝니다 */
.catalog__view-fill {
  position: absolute;
  inset: 0;
  background: var(--catalog-blue);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.7s cubic-bezier(0.65, 0, 0.35, 1);
}

.catalog__view:hover .catalog__view-fill {
  transform: scaleX(0.08);
}

.catalog__view[aria-pressed='true'] .catalog__view-fill {
  transform: scaleX(1);
}

.catalog__view-text {
  position: relative;
  transition: color 0.4s ease 0.15s;
}

.catalog__view[aria-pressed='true'] .catalog__view-text {
  color: #000;
}

.catalog__view-tick {
  width: 2rem;
  height: 2rem;
  background: #1b1e23;
}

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

.catalog__cta-box {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  background: var(--catalog-gray);
  color: #000;
  transition: background-color 0.3s ease;
}

.catalog__cta:hover {
  color: #fff;
}

.catalog__cta:hover .catalog__cta-box {
  background: var(--catalog-blue);
}

@media (width >= 1000px) {
  .catalog__body {
    grid-template-columns: minmax(0, 1fr) 19.5rem;
    align-items: start;
  }

  .catalog__step {
    grid-column: 1 / -1;
  }

  /* 막대와 이동 단추는 위성 목록 칸 아래에 붙어 오른쪽 필터 패널을 가리지 않습니다 */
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

@media (width <= 999px) {
  .catalog__side {
    order: -1;
  }

  .catalog__step {
    order: -2;
  }
}

@media (width <= 760px) {
  /* 좁은 화면은 참고 사이트처럼 큰 위성을 위에 두고 제목을 아래로 내립니다 */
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
