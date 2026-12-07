<script setup lang="ts">
// 하늘 지도입니다. 관측지에서 올려다본 하늘 전체를 원 하나에 담아(천정이 중심, 지평선이 테두리) 별·행성·위성·관측 대상을 그리는 SVG입니다.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { useObserver } from '@/entities/observer'
import { lookAngleAt, skyTracksJob, toSatrec, toSite, toTle, useOrbitJob, type Satellite } from '@/entities/satellite'
import { bodyPosition, BRIGHT_STARS, equatorialToHorizontal, PLANETS, projectHorizontal, TARGETS, type SkyBodyName } from '@/entities/sky'
import { formatUtc, MINUTE_MS } from '@/shared/lib'

// date: 그릴 시각, selectedId: 고른 관측 대상, satellites: 함께 찍을 위성들, highlight: 강조할 천체(이벤트 화면에서 씀)
// 기본값이 배열·객체여도 구조 분해에서는 그대로 적습니다(예전 withDefaults는 함수로 감싸야 했음).
const {
  date,
  selectedId,
  satellites,
  highlight = [],
} = defineProps<{ date: Date; selectedId: string; satellites: Satellite[]; highlight?: SkyBodyName[] }>()
// select: 지도에서 대상을 눌렀을 때 그 id를 부모에게 알립니다.
defineEmits<{ select: [id: string] }>()

const { t } = useI18n()
const observer = useObserver()

// 고도 30°와 60°에 그릴 보조 원
const RINGS = [30, 60]
// 고도(도) → 지도 중심에서의 거리. projectHorizontal과 같은 투영식입니다.
const ringRadius = (altitude: number): number => Math.tan(((90 - altitude) * Math.PI) / 180 / 2)
// 그릴 천체: 해, 달, 행성 다섯
const BODIES: SkyBodyName[] = ['Sun', 'Moon', ...PLANETS]

// 아래 계산들은 모두 같은 틀입니다: 하늘 위치를 구해 지도 좌표로 바꾸고, 지평선 아래(null)면 flatMap으로 빼 버립니다.
// 밝은 별: 밝을수록(등급이 작을수록) 크게 그리고, 아주 밝은 별(0.5등급 미만)만 이름을 적습니다.
const stars = computed(() =>
  BRIGHT_STARS.flatMap((star) => {
    const point = projectHorizontal(equatorialToHorizontal(star.ra, star.dec, date, observer.site))
    return point ? [{ ...point, name: star.name, r: Math.max(0.0035, 0.015 - star.magnitude * 0.0042), label: star.magnitude < 0.5 }] : []
  }),
)

// 해·달·행성
const bodies = computed(() =>
  BODIES.flatMap((name) => {
    const point = projectHorizontal(bodyPosition(name, date, observer.site))
    return point ? [{ ...point, name }] : []
  }),
)

// 관측 대상(퀘이사·은하·성운·성단)
const targets = computed(() =>
  TARGETS.flatMap((target) => {
    const point = projectHorizontal(equatorialToHorizontal(target.ra, target.dec, date, observer.site))
    return point ? [{ ...point, id: target.id, name: target.name, kind: target.kind }] : []
  }),
)

// 지금 하늘에 떠 있는 위성. 위성의 고도각·방위각을 그대로 지도 좌표로 바꿉니다.
const overhead = computed(() =>
  satellites.flatMap((satellite) => {
    const look = lookAngleAt(toSatrec(satellite.line1, satellite.line2), date, observer.site)
    if (!look) return []
    const point = projectHorizontal({ altitude: look.elevation, azimuth: look.azimuth })
    return point ? [{ ...point, id: satellite.noradId, name: satellite.name, military: satellite.category === 'military' }] : []
  }),
)

// ── 위성 통과 궤적 ──
// 저궤도 위성은 몇 분 만에 하늘을 가로지릅니다. 지금 떠 있는 저궤도 위성이 지평선에서 떠서 질 때까지의 길을 선으로 그립니다
// (중궤도·정지궤도 위성은 거의 움직이지 않아 선을 그리지 않습니다).
// [성능] 길은 시각이 1분 바뀔 때만 웹 워커에서 다시 계산합니다(useOrbitJob). 길 자체는 그대로이고 "지금 어디쯤인지"만 매번 다시 나눕니다.
const minuteKey = computed(() => Math.floor(date.getTime() / MINUTE_MS))
const { result: trackRows } = useOrbitJob(
  () => {
    const tles = satellites.filter((satellite) => satellite.orbit === 'LEO').map(toTle)
    return tles.length ? { kind: 'skyTracks' as const, tles, site: toSite(observer.site), atMs: minuteKey.value * MINUTE_MS } : null
  },
  skyTracksJob,
  [],
)
// 점들을 SVG 경로 글자("M x y L x y …")로 바꿉니다.
const toPath = (points: { x: number; y: number }[]): string =>
  points.map((point, index) => `${index ? 'L' : 'M'}${point.x.toFixed(4)} ${point.y.toFixed(4)}`).join('')
// 그릴 궤적: 지금 지나가는 중인 길만 골라, 지나온 부분(실선)과 갈 부분(점선)으로 나눕니다.
const tracks = computed(() => {
  const now = date.getTime()
  const military = new Set(satellites.filter((satellite) => satellite.category === 'military').map((satellite) => satellite.noradId))
  return trackRows.value.flatMap((row) =>
    row.runs.flatMap((run) => {
      // 지금 시각이 이 길의 시작과 끝 사이에 있어야 합니다(시각을 크게 옮긴 직후의 옛 계산 결과도 여기서 걸러짐).
      const first = run[0]
      const last = run.at(-1)
      if (!first || !last || now < first.time || now > last.time) return []
      // 지도 좌표로 바꿉니다(시각은 남겨 둠).
      const points = run.flatMap((point) => {
        const xy = projectHorizontal({ altitude: point.elevation, azimuth: point.azimuth })
        return xy ? [{ ...xy, time: point.time }] : []
      })
      // 지금 시각 바로 다음 점의 자리. 그 앞 점과의 사이를 시각 비율로 나눠 "지금 위치"를 구합니다.
      const next = points.findIndex((point) => point.time > now)
      const before = points[next - 1]
      const after = points[next]
      if (!before || !after) return []
      const ratio = (now - before.time) / (after.time - before.time)
      const here = { x: before.x + (after.x - before.x) * ratio, y: before.y + (after.y - before.y) * ratio }
      return [
        {
          key: `${row.noradId}-${first.time}`,
          military: military.has(row.noradId),
          past: toPath([...points.slice(0, next), here]),
          future: toPath([here, ...points.slice(next)]),
        },
      ]
    }),
  )
})

// 화면 낭독기용 요약: 관측지, 시각, 떠 있는 위성 수와 대상 수
const summary = computed(() =>
  t('a11y.skySummary', {
    site: t(`sites.${observer.siteId}`),
    time: formatUtc(date, true),
    sats: overhead.value.length,
    targets: targets.value.length,
  }),
)
</script>

<template>
  <svg class="dome" viewBox="-1.14 -1.14 2.28 2.28" role="img" :aria-label="summary">
    <!-- viewBox(위): 지평선을 반지름 1인 원으로 두고 방위 글자가 들어갈 여백 0.14를 더한 좌표계입니다. 그래서 아래 숫자들이 모두 작습니다. -->
    <!-- defs: 바로 그리지 않고 이름을 붙여 두었다가 쓰는 것들. 가운데가 밝고 가장자리가 어두운 바탕 그라디언트입니다. -->
    <defs>
      <radialGradient id="dome-bg">
        <stop offset="0" stop-color="var(--raised)" />
        <stop offset="1" stop-color="var(--paper)" />
      </radialGradient>
    </defs>
    <!-- 하늘 원판, 고도 보조 원, 동서·남북 십자선 -->
    <circle r="1" fill="url(#dome-bg)" stroke="var(--line-strong)" stroke-width="0.004" />
    <circle v-for="ring in RINGS" :key="ring" :r="ringRadius(ring)" class="dome__line" />
    <line x1="-1" x2="1" class="dome__line" />
    <line y1="-1" y2="1" class="dome__line" />
    <!-- 방위: 하늘을 올려다본 지도라 동쪽이 왼쪽입니다. -->
    <g class="dome__labels">
      <text y="-1.05">{{ t('observatory.north') }}</text>
      <text y="1.09">{{ t('observatory.south') }}</text>
      <text x="-1.08" y="0.016">{{ t('observatory.east') }}</text>
      <text x="1.08" y="0.016">{{ t('observatory.west') }}</text>
    </g>

    <!-- 별. <title>은 마우스를 올리면 뜨는 이름표입니다. 이름 글자는 점들 위에 오도록 따로 한 번 더 돕니다. -->
    <g>
      <circle v-for="star in stars" :key="star.name" :cx="star.x" :cy="star.y" :r="star.r" fill="var(--ink)">
        <title>{{ star.name }}</title>
      </circle>
      <template v-for="star in stars" :key="`${star.name}-label`">
        <text v-if="star.label" :x="star.x + 0.022" :y="star.y + 0.01" class="dome__star-label">{{ star.name }}</text>
      </template>
    </g>

    <!-- 위성 통과 궤적: 지나온 길은 실선, 갈 길은 점선. 위성 표시 아래에 깔리도록 먼저 그립니다. -->
    <g>
      <g v-for="track in tracks" :key="track.key" class="dome__track" :class="{ 'dome__track--mil': track.military }">
        <path :d="track.past" />
        <path :d="track.future" class="dome__track-future" />
      </g>
    </g>

    <!-- 위성: 군사는 마름모(45° 돌린 네모), 나머지는 원 -->
    <g>
      <g v-for="satellite in overhead" :key="satellite.id" :transform="`translate(${satellite.x} ${satellite.y})`">
        <rect v-if="satellite.military" x="-0.009" y="-0.009" width="0.018" height="0.018" transform="rotate(45)" fill="var(--alert)" />
        <circle v-else r="0.007" fill="var(--signal-text)" />
        <title>{{ satellite.name }}</title>
      </g>
    </g>

    <!-- 해·달·행성: 해와 달은 크게, 해는 경고색. 강조 대상이면 테두리와 번지는 원을 더합니다. -->
    <g>
      <g v-for="body in bodies" :key="body.name" :transform="`translate(${body.x} ${body.y})`">
        <circle
          :r="body.name === 'Sun' || body.name === 'Moon' ? 0.028 : 0.014"
          :fill="body.name === 'Sun' ? 'var(--alert)' : 'var(--ink)'"
          stroke="var(--paper)"
          stroke-width="0.004"
        />
        <text x="0.036" y="0.012" class="dome__body-label">{{ body.name }}</text>
        <template v-if="highlight.includes(body.name)">
          <circle class="dome__mark" r="0.045" />
          <circle class="dome__ping dome__ping--body" r="0.05" />
        </template>
      </g>
    </g>

    <g>
      <!-- 지도에서 대상을 누르는 것은 마우스용 지름길입니다. 키보드로는 옆의 대상 목록 단추로 같은 일을 할 수 있어(docs/development.md) 아래 린트 규칙을 이 줄에서만 끕니다. -->
      <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
      <g
        v-for="target in targets"
        :key="target.id"
        class="dome__target"
        :class="{ 'dome__target--on': target.id === selectedId }"
        :transform="`translate(${target.x} ${target.y})`"
        @click="$emit('select', target.id)"
      >
        <!-- 투명한 원: 누를 수 있는 영역을 넓힙니다. 그 위에 네 귀퉁이 꺾쇠(조준 표시)를 그립니다. -->
        <circle r="0.04" fill="transparent" />
        <path
          d="M-0.022 -0.012V-0.022H-0.012M0.012 -0.022H0.022V-0.012M0.022 0.012V0.022H0.012M-0.012 0.022H-0.022V0.012"
          fill="none"
          stroke="currentColor"
          stroke-width="0.005"
        />
        <!-- 고른 대상에만 번지는 원과 이름을 보입니다. -->
        <circle v-if="target.id === selectedId" class="dome__ping" r="0.03" />
        <text v-if="target.id === selectedId" y="-0.04" class="dome__target-label">{{ target.name }}</text>
        <title>{{ target.name }}</title>
      </g>
    </g>
  </svg>
</template>

<style scoped>
/* 지도는 폭에 맞춰 비율대로 늘어납니다. */
.dome {
  display: block;
  width: 100%;
  height: auto;
}

/* 보조선(좌표계가 작아 선 굵기도 0.003처럼 작은 값) */
.dome__line {
  fill: none;
  stroke: var(--line);
  stroke-width: 0.003;
}

/* 위성 통과 궤적(지나온 길). 별·천체를 가리지 않게 반투명한 가는 선 */
.dome__track {
  fill: none;
  stroke: var(--signal-text);
  stroke-width: 0.004;
  stroke-linecap: round;
  opacity: 0.55;
}

/* 군사 위성의 궤적은 경고색 */
.dome__track--mil {
  stroke: var(--alert);
}

/* 갈 길은 점선 */
.dome__track-future {
  stroke-dasharray: 0.012 0.014;
}

/* 방위 글자 */
.dome__labels text {
  fill: var(--muted);
  font: 500 0.045px var(--font-mono);
  text-anchor: middle;
}

/* 별 이름 */
.dome__star-label {
  fill: var(--muted);
  font: 400 0.028px var(--font-mono);
}

/* 천체 이름 */
.dome__body-label {
  fill: var(--ink);
  font: 600 0.034px var(--font-mono);
}

/* 관측 대상 표시(색은 currentColor로 꺾쇠에 전달) */
.dome__target {
  color: var(--signal-text);
  cursor: pointer;
}

/* 고른 대상은 글자색으로 */
.dome__target--on {
  color: var(--ink);
}

/* 고른 대상의 이름 */
.dome__target-label {
  fill: var(--ink);
  font: 700 0.038px var(--font-mono);
  text-anchor: middle;
}

/* 강조 테두리 */
.dome__mark {
  fill: none;
  stroke: var(--alert);
  stroke-width: 0.005;
}

/* 천체 강조용 번지는 원은 경고색 */
.dome__ping--body {
  stroke: var(--alert);
}

/* 번지는 원. transform-box: fill-box → 변형 기준을 SVG 전체가 아니라 이 도형 자신으로 잡아 제자리에서 커지게 합니다. */
.dome__ping {
  fill: none;
  stroke: var(--signal-text);
  stroke-width: 0.004;
  transform-box: fill-box;
  transform-origin: center;
  animation: ping 2s var(--ease-out) infinite;
}

/* 모션이 꺼져 있으면 번지지 않습니다. */
[data-motion='off'] .dome__ping {
  animation: none;
}

/* 번지는 연출 */
@keyframes ping {
  from {
    transform: scale(0.6);
    opacity: 1;
  }

  to {
    transform: scale(2.6);
    opacity: 0;
  }
}
</style>
