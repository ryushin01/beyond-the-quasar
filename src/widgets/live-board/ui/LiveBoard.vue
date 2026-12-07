<script setup lang="ts">
// 홈의 실시간 현황판입니다. 추적 위성 수, 군사 위성 수, 대전 상공의 위성 수, ISS 고도·속도, 달 밝기를 큰 숫자로 보여 줍니다.
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import { useMissionClock } from '@/entities/clock'
import { SITES } from '@/entities/observer'
import { lookAngleAt, stateAt, toSatrec, type Satellite } from '@/entities/satellite'
import { moonInfo } from '@/entities/sky'
import { formatNumber, MINUTE_MS } from '@/shared/lib'
import { EASE, gsap, useGsapContext } from '@/shared/motion'

const { satellites } = defineProps<{ satellites: Satellite[] }>()

const { t } = useI18n()
const clock = useMissionClock()
const root = useTemplateRef<HTMLElement>('root')

// 현황판은 항상 대전 기준으로 셉니다(목록의 첫 관측지).
const DAEJEON = SITES[0]!
// 국제우주정거장의 NORAD 번호
const ISS_ID = 25544

// ISS의 지금 상태. 시계가 갈 때마다(0.25초) 다시 계산해 숫자가 살아 움직입니다.
const iss = computed(() => {
  const satellite = satellites.find((item) => item.noradId === ISS_ID)
  return satellite ? stateAt(toSatrec(satellite.line1, satellite.line2), clock.now) : null
})
// [성능] 아래 계산들은 비싸거나 천천히 바뀌므로 시계 틱마다 하지 않습니다.
// computed는 결과 값이 같으면 자신에게 기대는 계산을 다시 돌리지 않으므로, "초"나 "분"으로 줄인 값을 사이에 끼워 주기를 늦춥니다.
const second = computed(() => Math.floor(clock.now.getTime() / 1000))
const minute = computed(() => Math.floor(clock.now.getTime() / MINUTE_MS))
// 대전 하늘(고도각 5° 이상)에 떠 있는 위성 수: 위성 전체의 시선각을 구해야 하므로 1초에 한 번
const above = computed(() => {
  const date = new Date(second.value * 1000)
  return satellites.filter((item) => (lookAngleAt(toSatrec(item.line1, item.line2), date, DAEJEON)?.elevation ?? -1) >= 5).length
})
// 달의 밝은 부분 비율: 몇 시간에 1%쯤 바뀌므로 1분에 한 번이면 충분합니다.
const moon = computed(() => moonInfo(new Date(minute.value * MINUTE_MS)))
// 군사 위성 수: 목록이 바뀔 때만 다시 셉니다.
const militaryCount = computed(() => satellites.filter((item) => item.category === 'military').length)

// 타일 여섯 개. key는 번역 키(home.<key>)와 v-for의 key로 함께 씁니다.
const tiles = computed(() => [
  { key: 'boardTracked', value: formatNumber(satellites.length), unit: '' },
  { key: 'boardMilitary', value: formatNumber(militaryCount.value), unit: '', alert: true },
  { key: 'boardAbove', value: formatNumber(above.value), unit: '' },
  { key: 'boardIssAlt', value: formatNumber(iss.value?.altitudeKm, 1), unit: 'km' },
  { key: 'boardIssSpeed', value: formatNumber(iss.value?.speedKmS, 2), unit: 'km/s' },
  { key: 'boardMoon', value: formatNumber(moon.value.illumination * 100, 0), unit: '%' },
])

// 구역이 화면의 70% 지점에 들어오면 타일이 위에서부터 차례로 드러납니다.
useGsapContext(root, () => {
  gsap.from('.board__tile', {
    autoAlpha: 0,
    // 아래쪽을 100% 잘라 낸 상태에서 시작 → 위에서 아래로 펼쳐집니다.
    clipPath: 'inset(0 0 100% 0)',
    duration: 0.9,
    ease: EASE.out,
    stagger: { each: 0.07, from: 'start' },
    // 끝난 뒤 clip-path를 지웁니다(남아 있으면 호버 효과 등이 잘릴 수 있음).
    clearProps: 'clipPath',
    scrollTrigger: { trigger: root.value, start: 'top 70%' },
  })
})

// 이 구역이 보이는 동안만 임무 시계를 돌립니다(시계는 쓰는 화면 수를 셈).
onMounted(() => clock.start())
onBeforeUnmount(() => clock.stop())
</script>

<template>
  <section ref="root" class="board" aria-labelledby="board-title">
    <header class="board__head">
      <p class="board__eyebrow">{{ t('home.boardEyebrow') }}</p>
      <h2 id="board-title" class="board__title">{{ t('home.boardTitle') }}</h2>
    </header>
    <!-- dl(설명 목록): "이름(dt) — 값(dd)" 쌍을 나타내는 HTML 요소입니다. -->
    <dl class="board__grid">
      <div v-for="tile in tiles" :key="tile.key" class="board__tile">
        <dt class="board__label">{{ t(`home.${tile.key}`) }}</dt>
        <dd class="board__value" :class="{ 'board__value--alert': tile.alert }">
          {{ tile.value }}<small v-if="tile.unit" class="board__unit">{{ tile.unit }}</small>
        </dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
/* 구역 여백: 화면 폭에 따라 4~9rem */
.board {
  padding: clamp(4rem, 10vw, 9rem) var(--margin);
  background: var(--paper);
}

/* 제목 묶음 */
.board__head {
  margin-bottom: 2.5rem;
}

/* 제목 위의 작은 글자 */
.board__eyebrow {
  margin: 0 0 0.5rem;
  color: var(--muted);
  font: 500 0.8125rem var(--font-mono);
}

/* 구역 제목 */
.board__title {
  margin: 0;
  font-size: clamp(2rem, 5vw, 4.75rem);
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.02em;
}

/* 타일 격자: 3칸. 격자의 위·왼쪽 선과 타일의 오른쪽·아래 선이 만나 표처럼 보입니다. */
.board__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin: 0;
  border-top: 1px solid var(--line-strong);
  border-left: 1px solid var(--line-strong);
}

/* 중간 화면: 2칸 */
@media (width <= 900px) {
  .board__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* 좁은 화면: 1칸 */
@media (width <= 520px) {
  .board__grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* 타일 하나: 이름은 위, 숫자는 아래 */
.board__tile {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 2.5rem;
  min-height: 13rem;
  padding: 1.25rem;
  border-right: 1px solid var(--line-strong);
  border-bottom: 1px solid var(--line-strong);
  transition:
    background-color 0.25s ease,
    color 0.25s ease;
}

/* 호버하면 색을 뒤집습니다. */
.board__tile:hover {
  background: var(--ink);
  color: var(--paper);
}

/* 항목 이름 */
.board__label {
  font-size: 0.9375rem;
  font-weight: 600;
}

/* 큰 숫자(고정폭·같은 폭 숫자로 값이 바뀌어도 흔들리지 않음) */
.board__value {
  margin: 0;
  font: 500 clamp(2.75rem, 6vw, 5.5rem) / 1 var(--font-mono);
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
}

/* 군사 위성 수는 경고색 */
.board__value--alert {
  color: var(--alert);
}

/* 호버로 색이 뒤집히면 경고색 대신 뒤집힌 글자색을 따릅니다. */
.board__tile:hover .board__value--alert {
  color: inherit;
}

/* 단위(숫자의 1/4 크기) */
.board__unit {
  margin-left: 0.375rem;
  font-size: 0.25em;
  letter-spacing: 0;
}
</style>
