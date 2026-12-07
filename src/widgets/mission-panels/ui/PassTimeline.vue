<script setup lang="ts">
// 추적 위성과 관심 위성들의 24시간 통과 일정을 가로 막대(타임라인)로 보여 줍니다.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { useMissionClock } from '@/entities/clock'
import { useObserver } from '@/entities/observer'
import {
  passBrightness,
  scheduleJob,
  toSatrec,
  toSite,
  toTle,
  useOrbitJob,
  useTracking,
  useWatchlist,
  type Pass,
  type Satellite,
} from '@/entities/satellite'
import { ExportPassesButton } from '@/features/export-passes'
import { formatUtc, HOUR_MS, linearScale, MINUTE_MS, utcHourTicks } from '@/shared/lib'

const { satellite, satellites } = defineProps<{ satellite: Satellite; satellites: Satellite[] }>()

// 보여 줄 시간 폭
const HOURS = 24
// 한 번에 보여 줄 위성 수의 한도
const MAX_ROWS = 10
// 다시 계산하는 간격(임무 시각 기준 5분)
const STEP_MS = 5 * MINUTE_MS

const { t } = useI18n()
const clock = useMissionClock()
const observer = useObserver()
const tracking = useTracking()
const watchlist = useWatchlist()

const siteName = computed(() => t(`sites.${observer.siteId}`))

// [성능] 위성 여러 기를 24시간씩 계산하므로, 시작 시각을 5분 단위로 내림해 그 값이 바뀔 때만 다시 계산합니다.
const startMs = computed(() => Math.floor(clock.now.getTime() / STEP_MS) * STEP_MS)
// 일정에 넣을 위성: 관심 위성들. 추적 위성이 그 안에 없으면 맨 앞에 더합니다. 최대 10기
const subjects = computed(() => {
  const watched = satellites.filter((item) => watchlist.ids.includes(item.noradId))
  return (watched.some((item) => item.noradId === satellite.noradId) ? watched : [satellite, ...watched]).slice(0, MAX_ROWS)
})
// [성능] 위성 여러 기의 24시간 예측은 웹 워커가 계산합니다(useOrbitJob). 워커에는 번호와 궤도 요소만 보냅니다.
const { result: scheduled } = useOrbitJob(
  () => ({ kind: 'schedule' as const, tles: subjects.value.map(toTle), site: toSite(observer.site), fromMs: startMs.value, hours: HOURS }),
  scheduleJob,
  [],
)
// 일정표의 줄들(다음 통과가 빠른 순서). 돌아온 번호를 위성 정보로 바꿉니다(그 사이 목록에서 빠진 위성은 뺌).
const rows = computed(() => {
  const byId = new Map(subjects.value.map((item) => [item.noradId, item]))
  return scheduled.value.flatMap((row) => {
    const item = byId.get(row.satellite.noradId)
    return item ? [{ ...row, satellite: item }] : []
  })
})

// 달력으로 내려받을 일정. 맨눈으로 볼 수 있는 밝기의 통과는 제목에 표시되도록 visible을 붙입니다.
const exportItems = computed(() =>
  rows.value.map((row) => {
    const satrec = toSatrec(row.satellite.line1, row.satellite.line2)
    return {
      noradId: row.satellite.noradId,
      name: row.satellite.name,
      passes: row.passes.map((pass) => ({
        ...pass,
        visible: passBrightness(row.satellite, satrec, pass, observer.site)?.nakedEye ?? false,
      })),
    }
  }),
)

const endMs = computed(() => startMs.value + HOURS * HOUR_MS)
// 시각 → 가로 위치(0~100%). clamp: 범위를 벗어난 시각은 양 끝에 붙입니다.
const scale = computed(() => linearScale([startMs.value, endMs.value], [0, 100], { clamp: true }))
// 가로축 눈금(예: 00Z, 06Z …)
const ticks = computed(() =>
  utcHourTicks(startMs.value, endMs.value, 4).map((tick) => ({
    left: scale.value(tick),
    label: `${String(new Date(tick).getUTCHours()).padStart(2, '0')}Z`,
  })),
)
// "지금"을 나타내는 세로선의 위치
const nowLeft = computed(() => scale.value(clock.now.getTime()))

// 통과 하나를 막대로: 시작 위치와 폭(%). 아주 짧은 통과도 보이도록 폭은 최소 0.5%
const barStyle = (pass: Pass): Record<string, string> => {
  const left = scale.value(pass.aos.getTime())
  return { left: `${left}%`, width: `${Math.max(scale.value(pass.los.getTime()) - left, 0.5)}%` }
}
// 줄마다의 안내: 통과 없음 / 진행 중 / 다음 통과 시각
// (typeof rows.value)[number]: rows 배열의 "한 줄"의 타입을 뽑아냅니다.
const nextLabel = (row: (typeof rows.value)[number]): string => {
  if (!row.next) return t('schedule.none')
  const time = formatUtc(row.next.aos)
  return row.inProgress ? t('schedule.inProgress') : t('schedule.next', { time })
}
</script>

<template>
  <div class="schedule">
    <p class="schedule__caption">{{ t('schedule.caption', { site: siteName }) }}</p>
    <!-- 가로축 눈금. 막대 그림과 함께 장식이라 낭독기에서 숨기고, 줄마다의 글(다음 통과 시각·횟수)이 같은 정보를 전합니다. -->
    <div class="schedule__axis" aria-hidden="true">
      <span v-for="tick in ticks" :key="tick.left" :style="{ left: `${tick.left}%` }">{{ tick.label }}</span>
    </div>
    <ul class="schedule__rows">
      <li v-for="row in rows" :key="row.satellite.noradId" class="schedule__row">
        <!-- 위성 이름을 누르면 그 위성을 추적합니다. 지금 추적 중이면 눌린 상태입니다. -->
        <button
          type="button"
          class="schedule__name"
          :class="{ 'schedule__name--mil': row.satellite.category === 'military' }"
          :aria-pressed="tracking.trackedId === row.satellite.noradId"
          @click="tracking.trackedId = row.satellite.noradId"
        >
          {{ row.satellite.name }}
        </button>
        <p class="schedule__next">
          <span :class="{ schedule__live: row.inProgress }">{{ nextLabel(row) }}</span>
          <span>{{ t('schedule.count', { n: row.passes.length }) }}</span>
        </p>
        <!-- 타임라인: 지금 선 + 통과 막대들 -->
        <div class="schedule__track" aria-hidden="true">
          <i class="schedule__now" :style="{ left: `${nowLeft}%` }" />
          <i
            v-for="pass in row.passes"
            :key="pass.aos.getTime()"
            class="schedule__bar"
            :class="{ 'schedule__bar--mil': row.satellite.category === 'military' }"
            :style="barStyle(pass)"
          />
        </div>
      </li>
    </ul>
    <!-- 관심 위성이 없으면 추가하는 방법을 안내합니다. -->
    <p v-if="!watchlist.ids.length" class="schedule__hint">{{ t('schedule.hint') }}</p>
    <div class="schedule__actions">
      <ExportPassesButton :items="exportItems" :site-name="siteName" filename="watchlist-passes.ics" />
    </div>
  </div>
</template>

<style scoped>
/* 내보내기 단추 줄 */
.schedule__actions {
  padding: 0.25rem 1rem 0.75rem;
}

/* 설명 글 */
.schedule__caption {
  margin: 0;
  padding: 0.5rem 1rem;
  color: var(--muted);
  font-size: 0.75rem;
}

/* 가로축 눈금 줄(눈금 글자를 절대 위치로 놓기 위한 기준) */
.schedule__axis {
  position: relative;
  height: 1.25rem;
  margin: 0 1rem;
  color: var(--muted);
  font: 400 0.6875rem var(--font-mono);
}

/* 눈금 글자: 자기 폭의 절반만큼 왼쪽으로 당겨 가운데를 맞춥니다. */
.schedule__axis span {
  position: absolute;
  transform: translateX(-50%);
}

/* 첫 눈금은 왼쪽 끝에서 잘리지 않게 당기지 않습니다. */
.schedule__axis span:first-child {
  transform: none;
}

/* 목록 기본 모양 지우기 */
.schedule__rows {
  margin: 0;
  padding: 0;
  list-style: none;
}

/* 위성 한 줄 */
.schedule__row {
  padding: 0.375rem 1rem 0.625rem;
  border-top: 1px solid var(--line);
}

/* 위성 이름 단추(글자처럼 보이게) */
.schedule__name {
  display: block;
  width: 100%;
  min-height: 1.5rem;
  padding: 0;
  background: transparent;
  border: 0;
  color: var(--ink);
  font: 600 0.8125rem var(--font-sans);
  text-align: left;
  cursor: pointer;
}

/* 호버하거나 추적 중이면 신호색 */
.schedule__name:hover,
.schedule__name[aria-pressed='true'] {
  color: var(--signal-text);
}

/* 군사 위성은 이름 앞에 경고색 마름모 */
.schedule__name--mil::before {
  content: '◆ ';
  color: var(--alert);
}

/* 다음 통과 안내와 횟수 */
.schedule__next {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  margin: 0 0 0.375rem;
  color: var(--muted);
  font: 400 0.6875rem var(--font-mono);
}

/* 진행 중인 통과는 강조 */
.schedule__live {
  color: var(--signal-text);
  font-weight: 600;
}

/* 타임라인 바탕 */
.schedule__track {
  position: relative;
  height: 0.75rem;
  background: var(--line);
  overflow: hidden;
}

/* 통과 막대: 왼쪽에서부터 자라며 나타납니다(backwards: 시작 전에도 첫 모습을 유지). */
.schedule__bar {
  position: absolute;
  top: 0;
  bottom: 0;
  min-width: 2px;
  background: var(--signal-text);
  transform-origin: left;
  animation: schedule-in 0.8s var(--ease-out) backwards;
}

/* 군사 위성의 막대는 경고색 */
.schedule__bar--mil {
  background: var(--alert);
}

/* 지금을 나타내는 세로선(막대 위에) */
.schedule__now {
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 1;
  width: 1px;
  background: var(--ink);
}

/* 관심 위성 안내 */
.schedule__hint {
  margin: 0;
  padding: 0.75rem 1rem;
  border-top: 1px solid var(--line);
  font-size: 0.8125rem;
}

/* 막대가 자라는 연출(from만 적으면 끝은 원래 상태) */
@keyframes schedule-in {
  from {
    transform: scaleX(0);
  }
}
</style>
