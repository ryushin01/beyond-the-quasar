<script setup lang="ts">
// 궤도 분포도입니다. 가로축은 궤도 경사각, 세로축은 고도(로그 눈금)로 모든 위성을 점으로 찍은 SVG 산점도입니다.
import { useElementSize } from '@vueuse/core'
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import { ORBITS, countBy, type Satellite } from '@/entities/satellite'
import { useSatelliteFilter } from '@/features/filter-satellites'
import { formatNumber, linearScale, logScale } from '@/shared/lib'

const { satellites } = defineProps<{ satellites: Satellite[] }>()
// open: 점을 눌러 그 위성의 상세를 열어 달라고 부모에게 알립니다.
const emit = defineEmits<{ open: [satellite: Satellite] }>()

const { t } = useI18n()
const store = useSatelliteFilter()

// SVG 좌표를 화면 픽셀 수에 맞춥니다. 고정 좌표로 두면 좁은 화면에서 그림이 줄어들며 글자도 같이 작아지기 때문입니다.
const plot = useTemplateRef<HTMLElement>('plot')
const { width: plotWidth } = useElementSize(plot)
// 아직 크기를 모르면(0) 900으로 둡니다.
const WIDTH = computed(() => Math.round(plotWidth.value) || 900)
const narrow = computed(() => WIDTH.value < 600)
const HEIGHT = computed(() => (narrow.value ? 380 : 480))
// 축 글자가 들어갈 안쪽 여백
const PAD = { top: 16, right: 16, bottom: 44, left: 60 }
// 마우스에서 이 거리(px) 안의 점을 "가리킨 점"으로 봅니다.
const HIT_RADIUS = 28
// 정지궤도 고도(km)
const GEO_KM = 35786

// 가로 눈금: 경사각 0~150° → x 좌표
const x = computed(() => linearScale([0, 150], [PAD.left, WIDTH.value - PAD.right]))
// 세로 눈금: 고도 200~200,000 km → y 좌표. 저궤도(수백 km)와 정지궤도(3만 6천 km)를 한 그림에 담으려고 로그 눈금을 씁니다.
const y = computed(() => logScale([200, 200_000], [HEIGHT.value - PAD.bottom, PAD.top], { clamp: true }))
const xTicks = [0, 30, 60, 90, 120, 150]
// 좁은 화면에서는 세로 눈금 수를 줄입니다.
const yTicks = computed(() =>
  narrow.value ? [200, 1000, 10_000, 100_000] : [200, 500, 1000, 2000, 5000, 10_000, 20_000, 50_000, 100_000, 200_000],
)

// 필터를 통과한 위성들. 아래 두 계산이 함께 쓰도록 한 번만 거릅니다.
const shown = computed(() => store.apply(satellites))
// 통과한 위성의 번호 모음. Set은 "들어 있는지"를 빠르게 확인할 수 있습니다.
const visibleIds = computed(() => new Set(shown.value.map((satellite) => satellite.noradId)))

// 화면에 찍을 점들. 필터에서 빠진 위성도 흐리게 남겨 전체 분포를 볼 수 있게 합니다.
const points = computed(() =>
  satellites.flatMap((satellite, index) => {
    const { apogeeKm, perigeeKm, inclinationDeg } = satellite
    // 값이 하나라도 없으면 찍을 수 없으므로 뺍니다.
    if (apogeeKm === null || perigeeKm === null || inclinationDeg === null) return []
    return [
      {
        satellite,
        // 나타나는 연출을 조금씩 늦추는 데 쓰는 순번
        index,
        x: x.value(inclinationDeg),
        // 점의 높이는 원지점과 근지점의 평균
        y: y.value((apogeeKm + perigeeKm) / 2),
        // 타원 궤도는 근지점~원지점 사이를 세로선으로 함께 보여 줍니다.
        top: y.value(apogeeKm),
        bottom: y.value(perigeeKm),
        military: satellite.category === 'military',
        shown: visibleIds.value.has(satellite.noradId),
      },
    ]
  }),
)

// 마우스가 가리키는 점
const hovered = ref<(typeof points.value)[number] | null>(null)
const svg = useTemplateRef<SVGSVGElement>('svg')

// 마우스 위치에서 가장 가까운(필터를 통과한) 위성을 찾습니다.
// 작은 점을 정확히 겨누지 않아도 되게 하려는 것입니다(KWCAG 6.1.3 조작 가능한 크기).
function nearest(event: PointerEvent | MouseEvent) {
  const box = svg.value?.getBoundingClientRect()
  if (!box?.width) return null
  // 화면 좌표를 SVG 좌표로 바꿉니다.
  const px = ((event.clientX - box.left) / box.width) * WIDTH.value
  const py = ((event.clientY - box.top) / box.height) * HEIGHT.value
  let best: (typeof points.value)[number] | null = null
  // "지금까지의 가장 가까운 거리". 반경에서 시작하므로 반경 밖의 점은 뽑히지 않습니다.
  let bestDistance = HIT_RADIUS
  for (const point of points.value) {
    if (!point.shown) continue
    const distance = Math.hypot(point.x - px, point.y - py)
    if (distance < bestDistance) {
      best = point
      bestDistance = distance
    }
  }
  return best
}

// 클릭: 가까운 위성이 있으면 상세를 엽니다.
function onClick(event: MouseEvent): void {
  const point = nearest(event)
  if (point) emit('open', point.satellite)
}

// 이름표 위치: 점의 자리를 %로 바꾸고, 오른쪽·아래쪽 가장자리에서는 반대편으로 뒤집어 잘리지 않게 합니다.
const tooltipStyle = computed(() => {
  if (!hovered.value) return {}
  const left = (hovered.value.x / WIDTH.value) * 100
  const top = (hovered.value.y / HEIGHT.value) * 100
  return {
    left: `${left}%`,
    top: `${top}%`,
    transform: `translate(${left > 60 ? 'calc(-100% - 12px)' : '12px'}, ${top > 70 ? 'calc(-100% - 8px)' : '8px'})`,
  }
})

// 화면 낭독기용 요약: 보이는 위성 수와 궤도 종류별 개수
const orbitCounts = computed(() => countBy(shown.value, (satellite) => satellite.orbit))
const summary = computed(() =>
  t('orbitMap.summary', {
    n: visibleIds.value.size,
    list: ORBITS.map((orbit) => `${orbit} ${orbitCounts.value.get(orbit) ?? 0}`).join(', '),
  }),
)
</script>

<template>
  <figure class="scatter">
    <figcaption class="sr-only">{{ summary }}</figcaption>
    <div ref="plot" class="scatter__plot">
      <!-- 분포도에서 위성을 누르는 것은 마우스용 지름길입니다. 키보드로는 위성 목록에서 같은 일을 할 수 있어(docs/DEVELOPMENT.md) 아래 린트 규칙을 이 줄에서만 끕니다. -->
      <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
      <svg
        ref="svg"
        :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
        role="img"
        :aria-label="summary"
        :class="{ 'scatter__svg--hit': hovered }"
        @pointermove="hovered = nearest($event)"
        @pointerleave="hovered = null"
        @click="onClick"
      >
        <!-- 눈금선 -->
        <g class="scatter__grid">
          <line v-for="tick in yTicks" :key="`y${tick}`" :x1="PAD.left" :x2="WIDTH - PAD.right" :y1="y(tick)" :y2="y(tick)" />
          <line v-for="tick in xTicks" :key="`x${tick}`" :y1="PAD.top" :y2="HEIGHT - PAD.bottom" :x1="x(tick)" :x2="x(tick)" />
        </g>
        <!-- 축 숫자와 축 이름 -->
        <g class="scatter__axis">
          <text v-for="tick in yTicks" :key="`yl${tick}`" :x="PAD.left - 8" :y="y(tick) + 4" text-anchor="end">
            {{ formatNumber(tick) }}
          </text>
          <text v-for="tick in xTicks" :key="`xl${tick}`" :x="x(tick)" :y="HEIGHT - PAD.bottom + 18" text-anchor="middle">{{ tick }}°</text>
          <text :x="WIDTH - PAD.right" :y="HEIGHT - 6" text-anchor="end">{{ t('orbitMap.axisInclination') }}</text>
          <text :x="PAD.left" :y="HEIGHT - 6" text-anchor="start">{{ t('orbitMap.axisAltitude') }}</text>
        </g>
        <!-- 기준선: 정지궤도대와 저궤도 한계(2,000 km) -->
        <g class="scatter__ref">
          <line :x1="PAD.left" :x2="WIDTH - PAD.right" :y1="y(GEO_KM)" :y2="y(GEO_KM)" />
          <text :x="WIDTH - PAD.right - 4" :y="y(GEO_KM) - 6" text-anchor="end">{{ t('orbitMap.geoBelt') }}</text>
          <line :x1="PAD.left" :x2="WIDTH - PAD.right" :y1="y(2000)" :y2="y(2000)" />
          <text :x="WIDTH - PAD.right - 4" :y="y(2000) + 14" text-anchor="end">{{ t('orbitMap.leoLimit') }}</text>
        </g>
        <!-- 위성 점들. --i는 CSS에서 나타나는 시점을 순번만큼 늦추는 데 씁니다. -->
        <g
          v-for="point in points"
          :key="point.satellite.noradId"
          class="scatter__point"
          :class="{
            'scatter__point--mil': point.military,
            'scatter__point--dim': !point.shown,
            'scatter__point--on': hovered?.satellite.noradId === point.satellite.noradId,
          }"
          :style="{ '--i': point.index }"
        >
          <!-- 근지점~원지점 세로선: 12px보다 길 때만(거의 원 궤도면 생략) -->
          <line v-if="point.bottom - point.top > 12" class="scatter__span" :x1="point.x" :x2="point.x" :y1="point.top" :y2="point.bottom" />
          <!-- 군사 위성은 마름모, 나머지는 원(색만이 아니라 모양으로도 구분) -->
          <path
            class="scatter__mark"
            :transform="`translate(${point.x} ${point.y})`"
            :d="point.military ? 'M0 -6.5 6.5 0 0 6.5 -6.5 0Z' : 'M-4.5 0a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0'"
          />
        </g>
      </svg>
      <!-- 가리킨 위성의 이름표 -->
      <div v-if="hovered" class="scatter__tip" :style="tooltipStyle" aria-hidden="true">
        <strong>{{ hovered.satellite.name }}</strong>
        <span>{{ t(`missions.${hovered.satellite.mission}`) }}</span>
        <span
          >{{ formatNumber(hovered.satellite.inclinationDeg, 1) }}° · {{ formatNumber(hovered.satellite.perigeeKm) }}–{{
            formatNumber(hovered.satellite.apogeeKm)
          }}
          km</span
        >
      </div>
    </div>
    <div class="scatter__legend">
      <span><i class="scatter__key scatter__key--mil" aria-hidden="true" />{{ t('control.legendMilitary') }}</span>
      <span><i class="scatter__key" aria-hidden="true" />{{ t('control.legendOther') }}</span>
      <span class="scatter__hint">{{ t('orbitMap.hint') }}</span>
    </div>
  </figure>
</template>

<style scoped>
/* figure의 기본 바깥 여백 지우기 */
.scatter {
  margin: 0;
}

/* 그림 틀(이름표를 절대 위치로 놓기 위한 기준) */
.scatter__plot {
  position: relative;
  border: 1px solid var(--line);
}

/* 그림은 틀 폭에 맞춥니다. */
svg {
  display: block;
  width: 100%;
  height: auto;
}

/* 가리킨 점이 있을 때는 손가락 커서 */
.scatter__svg--hit {
  cursor: pointer;
}

/* 눈금선 */
.scatter__grid line {
  stroke: var(--line);
  stroke-width: 1;
}

/* 축·기준선 글자 */
.scatter__axis text,
.scatter__ref text {
  fill: var(--muted);
  font: 400 12px var(--font-mono);
}

/* 기준선은 점선 */
.scatter__ref line {
  stroke: var(--line-strong);
  stroke-dasharray: 2 5;
}

/* 위성 점: 순번(--i)에 5ms씩 곱해 차례로 나타납니다. */
.scatter__mark {
  fill: var(--signal-text);
  transition: opacity 0.35s ease;
  animation: scatter-in 0.7s var(--ease-out) backwards;
  animation-delay: calc(var(--i) * 5ms);
}

/* 근지점~원지점 세로선 */
.scatter__span {
  stroke: var(--signal-text);
  stroke-opacity: 0.45;
  transition: opacity 0.35s ease;
}

/* 군사 위성의 점은 경고색 */
.scatter__point--mil .scatter__mark {
  fill: var(--alert);
}

/* 군사 위성의 세로선도 경고색 */
.scatter__point--mil .scatter__span {
  stroke: var(--alert);
}

/* 필터에서 빠진 위성은 흐리게 */
.scatter__point--dim .scatter__mark,
.scatter__point--dim .scatter__span {
  opacity: 0.12;
}

/* 가리킨 점에는 테두리 */
.scatter__point--on .scatter__mark {
  stroke: var(--ink);
  stroke-width: 2;
}

/* 서서히 나타나는 연출 */
@keyframes scatter-in {
  from {
    opacity: 0;
  }
}

/* 이름표(마우스 조작은 통과시켜 아래 그림이 받게 함) */
.scatter__tip {
  position: absolute;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  max-width: 16rem;
  padding: 0.5rem 0.625rem;
  background: var(--ink);
  color: var(--paper);
  font-size: 0.75rem;
  pointer-events: none;
}

/* 이름표의 위성 이름 */
.scatter__tip strong {
  font-size: 0.8125rem;
}

/* 범례와 안내 */
.scatter__legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1rem;
  margin-top: 0.75rem;
  font-size: 0.8125rem;
}

/* 기호와 글자를 한 줄로 */
.scatter__legend > span {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
}

/* 기호: 기본은 신호색 원 */
.scatter__key {
  display: inline-block;
  width: 0.625rem;
  height: 0.625rem;
  background: var(--signal-text);
  border-radius: 50%;
}

/* 군사 위성: 경고색 마름모 */
.scatter__key--mil {
  background: var(--alert);
  border-radius: 0;
  transform: rotate(45deg);
}

/* 조작 안내(흐린 글자) */
.scatter__hint {
  color: var(--muted);
}
</style>
