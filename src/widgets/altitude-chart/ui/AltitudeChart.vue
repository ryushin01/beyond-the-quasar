<script setup lang="ts">
// 관측 대상이 밤사이 얼마나 높이 뜨는지 보여 주는 선 차트(SVG)입니다.
// line: 점 목록을 SVG 경로 글자(d 속성)로 바꿔 주는 d3 함수
import { line } from 'd3-shape'
import { computed, nextTick, onMounted, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { useObserver } from '@/entities/observer'
import { altitudeCurve, nightBrief, type DeepSkyTarget } from '@/entities/sky'
import { formatUtc, HOUR_MS, linearScale, MINUTE_MS, utcHourTicks } from '@/shared/lib'
import { gsap, useMotionPreference } from '@/shared/motion'

// target: 관측 대상, from: 차트를 시작할 시각
const { target, from } = defineProps<{ target: DeepSkyTarget; from: Date }>()

const { t } = useI18n()
const observer = useObserver()
const { enabled } = useMotionPreference()
// 곡선 <path> 요소(그려지는 연출에 씀)
const curvePath = useTemplateRef<SVGPathElement>('curvePath')

// SVG 안에서 쓰는 좌표 크기(viewBox)와 안쪽 여백. 실제 화면 크기는 CSS가 정하고 그림은 비율대로 늘어납니다.
const WIDTH = 720
const HEIGHT = 260
const PAD = { top: 16, right: 16, bottom: 28, left: 44 }
// 차트가 보여 주는 시간 폭
const SPAN_HOURS = 16
// 시작 시각을 묶는 단위
const BUCKET_MS = 15 * MINUTE_MS

// 시작 시각을 15분 단위로 내림합니다. 슬라이더를 조금 움직일 때마다 곡선을 다시 계산하지 않으려는 것입니다.
const startMs = computed(() => Math.floor(from.getTime() / BUCKET_MS) * BUCKET_MS)
// 10분 간격의 고도 점들
const points = computed(() =>
  altitudeCurve(target.ra, target.dec, observer.site, new Date(startMs.value), { hours: SPAN_HOURS, stepMin: 10 }),
)
const endMs = computed(() => startMs.value + SPAN_HOURS * HOUR_MS)
// 가로 눈금: 시각 → x 좌표
const x = computed(() => linearScale([startMs.value, endMs.value], [PAD.left, WIDTH - PAD.right]))
// 세로 눈금: 고도(−30°~90°) → y 좌표. SVG는 y가 아래로 커지므로 치역을 거꾸로 줍니다.
const y = linearScale([-30, 90], [HEIGHT - PAD.bottom, PAD.top])

// 곡선의 경로 글자
const path = computed(
  () =>
    line<{ date: Date; altitude: number }>()
      .x((point) => x.value(point.date.getTime()))
      .y((point) => y(point.altitude))(points.value) ?? '',
)
// 가장 높이 뜨는 점. reduce로 "지금까지의 최고"와 하나씩 비교합니다(points는 비어 있지 않음).
const peak = computed(() => points.value.reduce((best, point) => (point.altitude > best.altitude ? point : best), points.value[0]!))

// 완전히 어두운 시간대(천문 박명 끝~시작)를 차트 뒤에 칠할 사각형. 백야처럼 없으면 null
const night = computed(() => {
  const brief = nightBrief(new Date(startMs.value), observer.site)
  if (!brief.duskAstronomical || !brief.dawnAstronomical) return null
  // 차트 범위를 넘지 않게 자릅니다.
  const start = Math.max(x.value(brief.duskAstronomical.getTime()), PAD.left)
  const end = Math.min(x.value(brief.dawnAstronomical.getTime()), WIDTH - PAD.right)
  return end > start ? { x: start, width: end - start } : null
})

// 가로축 눈금: UTC 정시(예: 12Z)
const xTicks = computed(() =>
  utcHourTicks(startMs.value, endMs.value, 6).map((tick) => ({
    x: x.value(tick),
    label: `${String(new Date(tick).getUTCHours()).padStart(2, '0')}Z`,
  })),
)
// 세로축 눈금(도)
const yTicks = [0, 30, 60, 90]

// 화면 낭독기용 요약 글(차트 그림은 낭독기가 읽을 수 없으므로 핵심을 글로 전함)
const summary = computed(() =>
  t('a11y.chartSummary', { name: target.name, max: Math.round(peak.value.altitude), time: formatUtc(peak.value.date) }),
)

// 곡선이 왼쪽부터 그려지는 연출입니다.
function animate(): void {
  const element = curvePath.value
  // 요소가 없거나, 모션이 꺼졌거나, 길이를 잴 수 없는 환경(jsdom)이면 하지 않습니다.
  if (!element || !enabled.value || typeof element.getTotalLength !== 'function') return
  const length = element.getTotalLength()
  // 점선 한 칸을 선 전체 길이로 잡고, 그만큼 밀어 숨겼다가(offset) 0으로 되돌리면 선이 그려지는 것처럼 보입니다.
  gsap.fromTo(
    element,
    { strokeDasharray: length, strokeDashoffset: length },
    // clearProps: 끝난 뒤 넣었던 스타일을 지워 원래 상태로 돌려놓습니다.
    { strokeDashoffset: 0, duration: 1.1, ease: 'expo.out', clearProps: 'strokeDasharray,strokeDashoffset' },
  )
}

// 처음 화면에 붙었을 때
onMounted(animate)
// 대상이 바뀌었을 때. 새 곡선이 DOM에 반영된 뒤(nextTick) 길이를 재야 합니다.
watch(
  () => target.id,
  () => nextTick(animate),
)
</script>

<template>
  <figure class="chart">
    <figcaption class="sr-only">{{ summary }}</figcaption>
    <svg :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" aria-hidden="true">
      <!-- 어두운 시간대 -->
      <rect v-if="night" :x="night.x" :y="PAD.top" :width="night.width" :height="HEIGHT - PAD.top - PAD.bottom" fill="var(--raised)" />
      <!-- 세로축 눈금선과 숫자. 0°(지평선)만 진한 선입니다. -->
      <g v-for="tick in yTicks" :key="tick">
        <line
          :x1="PAD.left"
          :x2="WIDTH - PAD.right"
          :y1="y(tick)"
          :y2="y(tick)"
          :stroke="tick === 0 ? 'var(--line-strong)' : 'var(--line)'"
        />
        <text :x="PAD.left - 8" :y="y(tick) + 4" text-anchor="end" class="chart__tick">{{ tick }}°</text>
      </g>
      <!-- 가로축 눈금과 시각 -->
      <g v-for="tick in xTicks" :key="tick.x">
        <line :x1="tick.x" :x2="tick.x" :y1="HEIGHT - PAD.bottom" :y2="HEIGHT - PAD.bottom + 5" stroke="var(--line-strong)" />
        <text :x="tick.x" :y="HEIGHT - 8" text-anchor="middle" class="chart__tick">{{ tick.label }}</text>
      </g>
      <!-- 고도 곡선 -->
      <path ref="curvePath" :d="path" fill="none" stroke="var(--signal-text)" stroke-width="2" />
      <!-- 최고점 표시 -->
      <g :transform="`translate(${x(peak.date.getTime())} ${y(peak.altitude)})`">
        <circle r="4" fill="var(--ink)" />
        <text y="-10" text-anchor="middle" class="chart__peak">{{ Math.round(peak.altitude) }}°</text>
      </g>
    </svg>
  </figure>
</template>

<style scoped>
/* figure의 기본 바깥 여백 지우기 */
.chart {
  margin: 0;
}

/* 그림은 폭에 맞춰 비율대로 늘어납니다. */
.chart svg {
  display: block;
  width: 100%;
  height: auto;
}

/* 눈금 글자(SVG 글자는 color가 아니라 fill로 색을 줌) */
.chart__tick {
  fill: var(--muted);
  font: 400 11px var(--font-mono);
}

/* 최고점 숫자 */
.chart__peak {
  fill: var(--ink);
  font: 600 13px var(--font-mono);
}
</style>
