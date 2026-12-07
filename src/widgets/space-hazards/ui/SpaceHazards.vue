<script setup lang="ts">
// 우주 위험 요소 패널입니다. 왼쪽은 우주 기상(NOAA 등급과 Kp 지수), 오른쪽은 지구에 가까이 오는 소행성 표입니다.
import { useElementVisibility, useIntervalFn, useNow } from '@vueuse/core'
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { estimateDiameterM, recentApproaches, toLunarDistances, upcomingApproaches, useCloseApproaches } from '@/entities/asteroid'
import { useSpaceWeather, type ScaleKey } from '@/entities/space-weather'
import { formatNumber, MINUTE_MS } from '@/shared/lib'

// now: 기준 시각을 고정하고 싶을 때(테스트·스토리). 주지 않으면 실제 시각을 씁니다. limit: 표에 보일 줄 수
// 구조 분해에서 "now: fixedNow"는 prop 이름은 now 그대로 두고 이 파일 안에서만 fixedNow라는 이름으로 쓰겠다는 뜻입니다.
const { now: fixedNow, limit = 6 } = defineProps<{ now?: Date; limit?: number }>()

const { t } = useI18n()
const root = useTemplateRef<HTMLElement>('root')

// 패널이 화면에 들어온(200px 앞까지 온) 뒤에만 자료를 받습니다. 보지 않는 사람은 외부(NOAA)로 요청하지 않습니다.
const visible = useElementVisibility(root, { rootMargin: '200px' })
// 한 번 들어오면 계속 참으로 둡니다(화면 밖으로 나갔다고 받은 자료를 버리지 않음).
const active = ref(false)
watch(
  visible,
  (value) => {
    if (value) active.value = true
  },
  { immediate: true },
)

// 화면을 열어 둔 채 접근 시각이 지나면 표에서 빠지도록 1분마다 "지금"을 갱신합니다.
const clock = useNow({ scheduler: (tick) => useIntervalFn(tick, MINUTE_MS) })
const now = computed(() => fixedNow ?? clock.value)

// 우주 기상과 소행성 접근 자료
const space = useSpaceWeather(active)
const neo = useCloseApproaches(active)

// NOAA 등급 타일 세 개(G·S·R). 등급은 0~5이고, 1 이상이면 위성·통신에 영향이 있을 수 있어 경고색으로 보입니다.
const scales = computed(() => {
  const weather = space.weather.value
  if (!weather) return []
  const today = weather.forecast[0]
  // 예보 값이 없는 날을 G0으로 치지 않도록, 값이 있는 날만 모읍니다. 하나도 없으면 줄표를 보입니다.
  const forecastG = weather.forecast.map((day) => day.g).filter((value): value is number => value !== null)
  // 타일 아래의 예보 문구
  const notes: Record<ScaleKey, string> = {
    g: t('hazards.forecastG', { n: forecastG.length ? Math.max(...forecastG) : '—' }),
    s: t('hazards.forecastS', { n: today?.s ?? '—' }),
    r: t('hazards.forecastR', { minor: today?.rMinor ?? '—', major: today?.rMajor ?? '—' }),
  }
  return (['g', 's', 'r'] as const).map((key) => ({ key, level: weather.now[key], note: notes[key] }))
})

// 지난 24시간의 Kp 막대 그래프(3시간 간격 8개). 막대 높이는 최대값 9 기준이고, 5(G1 폭풍) 이상은 경고색입니다.
const kp = computed(() => {
  const samples = space.weather.value?.kp.slice(-8) ?? []
  const latest = samples.at(-1) ?? null
  return {
    latest,
    // x: 막대의 가로 위치(12 간격), height: 높이(최소 1이라 0이어도 선이 보임)
    bars: samples.map((sample, index) => ({ x: index * 12, height: Math.max(1, (sample.kp / 9) * 36), storm: sample.kp >= 5 })),
    // 마지막 측정 시각 HH:MMZ
    time: latest ? `${latest.time.toISOString().slice(11, 16)}Z` : '',
  }
})

// 앞으로의 접근
const upcoming = computed(() => upcomingApproaches(neo.approaches.value, now.value, limit))
// 주간 갱신이 오래 멈춰 스냅샷의 접근이 모두 지나 버렸는지. 그렇다면 표를 비우지 않고 가장 최근의 "지난 접근"을 보여 줍니다.
const showingPast = computed(() => !upcoming.value.length)
// 표에 보일 줄들(보여 줄 글자를 미리 만들어 붙임)
const approaches = computed(() =>
  (showingPast.value ? recentApproaches(neo.approaches.value, now.value, limit) : upcoming.value).map((item) => {
    // 거리를 달 거리(LD)의 배수로
    const lunar = toLunarDistances(item.distanceAu)
    const size = item.absoluteMagnitude === null ? null : estimateDiameterM(item.absoluteMagnitude)
    const iso = item.date.toISOString()
    return {
      ...item,
      when: `${iso.slice(0, 10)} ${iso.slice(11, 16)}Z`,
      lunar,
      // 달보다 가까이 지나가면 경고색으로 표시합니다.
      closer: lunar < 1,
      size: size ? `${formatNumber(size.min)}–${formatNumber(size.max)} m` : '—',
    }
  }),
)
// NOAA에 닿지 못해 스냅샷을 보여 주고 있다면 그 스냅샷의 날짜(UTC). 실시간이면 null
const weatherSnapshotDate = computed(() => space.snapshotAt.value?.toISOString().slice(0, 10) ?? null)
// 소행성 스냅샷의 날짜
const snapshotDate = computed(() => neo.fetchedAt.value?.toISOString().slice(0, 10) ?? '—')
// 표 설명: 앞으로의 접근인지 지난 접근인지에 따라 문구가 달라집니다.
const neoCaption = computed(() => t(showingPast.value ? 'hazards.neoPastCaption' : 'hazards.neoCaption', { date: snapshotDate.value }))
</script>

<template>
  <div ref="root" class="hazards">
    <p class="hazards__lead">{{ t('hazards.lead') }}</p>
    <div class="hazards__grid">
      <!-- ① 우주 기상 -->
      <section class="hazards__weather" aria-labelledby="hazards-weather">
        <h3 id="hazards-weather" class="hazards__h label-mono">{{ t('hazards.weather') }} · NOAA SWPC</h3>
        <!-- 세 가지 상태: 받는 중 → 오류(다시 시도 단추) → 받은 값. role="alert"는 오류를 낭독기가 즉시 읽게 합니다. -->
        <p v-if="space.isPending.value" class="hazards__state" role="status">{{ t('hazards.loading') }}</p>
        <div v-else-if="space.isError.value" class="hazards__state" role="alert">
          <p>{{ t('hazards.loadError') }}</p>
          <q-btn outline square no-caps :label="t('hazards.retry')" @click="space.refetch()" />
        </div>
        <template v-else>
          <!-- 스냅샷을 보여 주는 중이면 그 사실과 날짜를 알립니다. -->
          <p v-if="weatherSnapshotDate" class="hazards__offline" role="status">{{ t('hazards.offline', { date: weatherSnapshotDate }) }}</p>
          <ul class="hazards__tiles">
            <li v-for="scale in scales" :key="scale.key" class="hazards__tile">
              <span class="label-mono">{{ t(`hazards.scales.${scale.key}`) }}</span>
              <span class="hazards__value" :class="{ 'hazards__value--alert': scale.level > 0 }">
                {{ scale.key.toUpperCase() }}{{ scale.level }}
                <small class="hazards__level">{{ t(`hazards.levels.${scale.level}`) }}</small>
              </span>
              <span class="hazards__note">{{ scale.note }}</span>
            </li>
            <!-- Kp 타일: 숫자 + 막대 그래프(장식이라 숨김, 숫자와 문구가 같은 정보를 전함) -->
            <li v-if="kp.latest" class="hazards__tile">
              <span class="label-mono">{{ t('hazards.kp') }}</span>
              <span class="hazards__value" :class="{ 'hazards__value--alert': kp.latest.kp >= 5 }">{{
                formatNumber(kp.latest.kp, 1)
              }}</span>
              <svg class="hazards__bars" viewBox="0 0 96 40" preserveAspectRatio="none" aria-hidden="true">
                <!-- 폭풍 기준선(Kp 5) -->
                <line class="hazards__threshold" x1="0" x2="96" :y1="40 - (5 / 9) * 36" :y2="40 - (5 / 9) * 36" />
                <rect
                  v-for="bar in kp.bars"
                  :key="bar.x"
                  :x="bar.x + 1"
                  :y="40 - bar.height"
                  width="10"
                  :height="bar.height"
                  :class="{ 'hazards__bar--storm': bar.storm }"
                  class="hazards__bar"
                />
              </svg>
              <span class="hazards__note">{{ t('hazards.kpNote', { time: kp.time }) }}</span>
            </li>
          </ul>
        </template>
      </section>

      <!-- ② 소행성 근접 접근 -->
      <section class="hazards__neo" aria-labelledby="hazards-neo">
        <h3 id="hazards-neo" class="hazards__h label-mono">{{ t('hazards.neo') }} · NASA/JPL CNEOS</h3>
        <p v-if="neo.isPending.value" class="hazards__state" role="status">{{ t('hazards.loading') }}</p>
        <div v-else-if="neo.isError.value" class="hazards__state" role="alert">
          <p>{{ t('hazards.neoLoadError') }}</p>
          <q-btn outline square no-caps :label="t('hazards.retry')" @click="neo.refetch()" />
        </div>
        <p v-else-if="!approaches.length" class="hazards__state">{{ t('hazards.neoNone', { date: snapshotDate }) }}</p>
        <template v-else>
          <!-- 좁은 화면에서는 표만 가로로 스크롤됩니다. 설명이 함께 밀려 나가지 않게 표 밖에 따로 보이고,
               표 안의 caption은 화면 낭독기용으로만 둡니다(같은 글이 두 번 읽히지 않게 바깥 것은 aria-hidden). -->
          <p class="hazards__caption" aria-hidden="true">{{ neoCaption }}</p>
          <!-- 가로 스크롤 영역: tabindex="0"으로 키보드 초점을 받아 화살표 키로 스크롤할 수 있게 합니다. -->
          <div class="hazards__scroll" role="region" tabindex="0" :aria-label="t('hazards.table')">
            <table class="table">
              <caption class="sr-only">
                {{
                  neoCaption
                }}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{{ t('hazards.date') }}</th>
                  <th scope="col">{{ t('hazards.name') }}</th>
                  <th scope="col">{{ t('hazards.distance') }}</th>
                  <th scope="col">{{ t('hazards.velocity') }}</th>
                  <th scope="col">{{ t('hazards.size') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in approaches" :key="`${item.designation}-${item.when}`">
                  <td>{{ item.when }}</td>
                  <th scope="row">{{ item.name }}</th>
                  <!-- 달보다 가까우면 색으로 강조하고, 색을 못 보는 사용자를 위해 낭독기용 글도 덧붙입니다. -->
                  <td :class="{ table__alert: item.closer }">
                    {{ t('hazards.ld', { n: formatNumber(item.lunar, 1) })
                    }}<span v-if="item.closer" class="sr-only"> ({{ t('hazards.closer') }})</span>
                  </td>
                  <td>{{ formatNumber(item.velocityKmS, 1) }} km/s</td>
                  <td>{{ item.size }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* 패널 설명 글 */
.hazards__lead {
  margin: 0;
  padding: 0.75rem 1rem;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 0.8125rem;
  line-height: 1.5;
}

/* 좁은 화면: 두 구역을 위아래로 */
.hazards__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  border-top: 1px solid var(--line);
}

/* 넓은 화면: 우주 기상(왼쪽)과 소행성(오른쪽, 조금 넓게)을 나란히 두고 사이에 선을 긋습니다. */
@media (width >= 1000px) {
  .hazards__grid {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
  }

  .hazards__neo {
    border-left: 1px solid var(--line);
  }
}

/* 구역 제목. Quasar 기본 스타일이 h3에 주는 큰 줄 높이(3.125rem)를 덮어씁니다. */
.hazards__h {
  margin: 0;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--line);
  line-height: 1.4;
}

/* 받는 중·오류·없음 안내 */
.hazards__state {
  margin: 0;
  padding: 1rem;
  color: var(--muted);
  font-size: 0.8125rem;
  line-height: 1.5;
}

/* 오류 문구와 단추 사이 간격 */
.hazards__state p {
  margin: 0 0 0.75rem;
}

/* 스냅샷 안내 */
.hazards__offline {
  margin: 0;
  padding: 0.625rem 1rem;
  border-bottom: 1px solid var(--line);
  color: var(--muted);
  font: 500 0.75rem/1.5 var(--font-mono);
}

/* 타일 격자: 2칸 × 2줄(G·S / R·Kp) */
.hazards__tiles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin: 0;
  padding: 0;
  list-style: none;
}

/* 타일 하나: 이름·값·설명을 세로로 */
.hazards__tile {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 1rem;
  border-bottom: 1px solid var(--line);
  border-left: 1px solid var(--line);
  transition:
    background-color 0.2s ease,
    color 0.2s ease;
}

/* 호버하면 색 뒤집기 */
.hazards__tile:hover {
  background: var(--ink);
  color: var(--paper);
}

/* 뒤집힌 타일 안의 작은 글자도 같은 색으로 */
.hazards__tile:hover .label-mono {
  color: inherit;
}

/* 큰 값 */
.hazards__value {
  font: 600 clamp(1.25rem, 1.9vw, 1.875rem) var(--font-mono);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

/* 등급 1 이상·폭풍 수준이면 경고색 */
.hazards__value--alert {
  color: var(--alert);
}

/* 등급 설명(작은 글자) */
.hazards__level {
  margin-left: 0.375rem;
  font: 500 0.75rem var(--font-mono);
}

/* 예보·시각 문구 */
.hazards__note {
  font: 500 0.6875rem/1.4 var(--font-mono);
  color: var(--muted);
}

/* 뒤집힌 타일에서는 문구도 같은 색으로 */
.hazards__tile:hover .hazards__note {
  color: inherit;
}

/* Kp 막대 그래프 크기 */
.hazards__bars {
  width: 100%;
  height: 2.5rem;
}

/* 막대 */
.hazards__bar {
  fill: var(--signal-text);
}

/* 폭풍 수준의 막대는 경고색 */
.hazards__bar--storm {
  fill: var(--alert);
}

/* 폭풍 기준선(점선). 그림이 늘어나도 선 굵기는 그대로 */
.hazards__threshold {
  stroke: var(--line-strong);
  stroke-dasharray: 2 2;
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}

/* 표 설명 */
.hazards__caption {
  margin: 0;
  padding: 0.625rem 1rem;
  color: var(--muted);
  font-size: 0.75rem;
  line-height: 1.5;
}

/* 표가 넘치면 가로 스크롤 */
.hazards__scroll {
  overflow-x: auto;
}

/* 소행성 이름은 줄바꿈하지 않습니다. */
.hazards__scroll tbody th {
  white-space: nowrap;
}
</style>
