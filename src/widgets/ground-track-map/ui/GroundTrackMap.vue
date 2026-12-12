<script setup lang="ts">
// 관제 화면의 지도입니다. 모든 위성의 지금 위치와 추적 위성의 궤적을 캔버스에 그립니다(평면 지도 ↔ 지구본).
import { useResizeObserver } from '@vueuse/core'
import { zoomIdentity, type ZoomTransform } from 'd3-zoom'
// shallowRef: 값이 "통째로 바뀔 때만" 반응하는 ref(안쪽 필드까지 추적하지 않아 가볍습니다).
import { computed, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { useMissionClock } from '@/entities/clock'
import { useObserver } from '@/entities/observer'
import { stateAt, toSatrec, type Satellite } from '@/entities/satellite'
import { subsolarPoint } from '@/entities/sky'
import { formatLatitude, formatLongitude, formatNumber } from '@/shared/lib'
import { gsap, useMotionPreference } from '@/shared/motion'

import { paintMap, readPalette, type MapPalette, type PlacedSatellite } from '../lib/paint'
import { buildProjection, dragRotation, nearestPoint, rotationToward, type MapMode, type MapTransform } from '../lib/projection'
import { createTrackGeometry } from '../lib/track'
import { attachMapZoom, type MapZoom } from '../lib/zoom'
import MapLegend from './MapLegend.vue'
import MapTools from './MapTools.vue'

// satellites: 지도에 찍을 위성들(필터 적용 후), tracked: 추적 중인 위성
const { satellites, tracked } = defineProps<{ satellites: Satellite[]; tracked: Satellite | null }>()
// select: 지도에서 위성을 눌렀을 때 그 번호를 부모에게 알립니다.
const emit = defineEmits<{ select: [noradId: number] }>()

const { t } = useI18n()
const clock = useMissionClock()
const observer = useObserver()
const { enabled } = useMotionPreference()

// 캔버스와 추적 위성 표식(DOM)
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const marker = useTemplateRef<HTMLElement>('marker')
// 지도 모양
const mode = ref<MapMode>('flat')
// 캔버스의 CSS 크기(px)
const size = shallowRef({ width: 0, height: 0 })
// 마우스가 가리키는 위성(이름표를 띄움)
const hovered = ref<{ name: string; x: number; y: number } | null>(null)

// 아래 값들은 화면(템플릿)에 직접 보이지 않고 그릴 때만 쓰므로, 반응형이 아닌 일반 변수로 둡니다.
// 반응형으로 만들면 매 프레임 바뀔 때마다 Vue가 쓸데없이 추적합니다.
// 지구본이 바라보는 방향. 한반도 부근(동경 127°, 북위 20°쯤)에서 시작합니다.
const rotation = { lambda: -127, phi: -20 }
const trackGeometry = createTrackGeometry()
// 지금 확대·이동 상태와, 바로 앞의 상태(끈 거리를 구하려고)
let transform: MapTransform = zoomIdentity
let lastTransform: MapTransform = zoomIdentity
let zoom: MapZoom | null = null
// 사용자가 지구본을 직접 돌렸는지(돌렸다면 추적 위성을 따라 자동으로 돌지 않음)
let userMovedGlobe = false
// 지구본 회전 연출이 진행 중인지
let globeTurning = false
// 마지막으로 그린 위성 자리(마우스로 고를 때 씀)
let positions: PlacedSatellite[] = []
// [성능] 색 묶음은 테마가 바뀔 때만 다시 읽습니다. getComputedStyle은 스타일 계산을 일으키는 비싼 호출이라 매 프레임 부르지 않습니다.
let palette: MapPalette | undefined
let paletteTheme: string | undefined

// 추적 위성의 지금 상태(위치·고도). 시계가 갈 때마다 다시 계산됩니다.
const trackedState = computed(() => (tracked ? stateAt(toSatrec(tracked.line1, tracked.line2), clock.now) : null))

// 화면 낭독기용 요약. 캔버스 그림은 읽을 수 없으므로 핵심(추적 위성의 위치와 위성 수)을 글로 전합니다.
const summary = computed(() =>
  tracked && trackedState.value
    ? t('a11y.mapSummary', {
        name: tracked.name,
        lat: formatLatitude(trackedState.value.latitude),
        lon: formatLongitude(trackedState.value.longitude),
        alt: formatNumber(trackedState.value.altitudeKm),
        count: satellites.length,
      })
    : t('control.map'),
)

// 지도 한 장을 그립니다.
function draw(): void {
  const element = canvas.value
  const context = element?.getContext('2d')
  // 아직 준비되지 않았으면(요소 없음, 크기 0) 그리지 않습니다.
  if (!element || !context || size.value.width === 0) return

  // 고해상도 화면에서 흐려지지 않게 캔버스의 실제 픽셀 수를 배율만큼 키웁니다(최대 2배).
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const { width, height } = size.value
  // 크기가 달라졌을 때만 바꿉니다(width·height를 쓰면 캔버스가 지워지고 다시 만들어짐).
  if (element.width !== Math.round(width * ratio)) element.width = Math.round(width * ratio)
  if (element.height !== Math.round(height * ratio)) element.height = Math.round(height * ratio)
  // 그리는 좌표는 CSS px 그대로 쓰도록 배율을 곱해 둡니다.
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.clearRect(0, 0, width, height)

  // 테마(<html data-theme>)가 바뀌었을 때만 색을 다시 읽습니다.
  const theme = document.documentElement.dataset.theme
  if (!palette || paletteTheme !== theme) {
    palette = readPalette(element)
    paletteTheme = theme
  }

  const state = trackedState.value
  const result = paintMap(context, {
    projection: buildProjection(mode.value, size.value, transform, rotation),
    mode: mode.value,
    palette,
    now: clock.now,
    sun: subsolarPoint(clock.now),
    satellites,
    trackedId: tracked?.noradId,
    track: tracked && state ? { ...trackGeometry.at(tracked, clock.now), state } : null,
    site: observer.site,
  })
  positions = result.positions

  // 추적 위성은 CSS로 깜빡이는 DOM 표식을 그 자리로 옮겨 보여 줍니다(캔버스에 매 프레임 그리는 것보다 쌈).
  if (marker.value) {
    const point = result.trackedPoint
    marker.value.style.display = point ? 'block' : 'none'
    if (point) marker.value.style.transform = `translate(${point[0]}px, ${point[1]}px)`
  }
}

// 지구본을 추적 위성 쪽으로 돌립니다. animated가 참이면 부드럽게 돕니다.
function followTracked(animated: boolean): void {
  if (mode.value !== 'globe' || !trackedState.value) return
  globeTurning = false
  const target = rotationToward(rotation, trackedState.value.longitude, trackedState.value.latitude)
  // 진행 중이던 회전 연출이 있으면 멈춥니다.
  gsap.killTweensOf(rotation)
  if (animated && enabled.value) {
    globeTurning = true
    // 일반 객체(rotation)의 숫자를 1.1초 동안 목표까지 바꾸고, 바뀔 때마다 다시 그립니다.
    gsap.to(rotation, {
      ...target,
      duration: 1.1,
      ease: 'expo.out',
      onUpdate: draw,
      onComplete: () => (globeTurning = false),
    })
  } else {
    // 연출 없이 바로 맞춥니다.
    Object.assign(rotation, target)
    draw()
  }
}

// 확대·끌기가 일어났을 때(d3-zoom이 부름)
function onZoom(next: ZoomTransform, fromUser: boolean): void {
  if (mode.value === 'globe') {
    // 지구본에서는 끈 거리를 "이동"이 아니라 "회전"으로 씁니다.
    Object.assign(rotation, dragRotation(rotation, next.x - lastTransform.x, next.y - lastTransform.y, next.k))
    if (fromUser) {
      userMovedGlobe = true
      // 사용자가 지구본을 잡으면 진행 중인 회전 연출을 멈춥니다(손과 연출이 다투지 않게).
      gsap.killTweensOf(rotation)
      globeTurning = false
    }
  }
  lastTransform = next
  transform = next
  draw()
}

// ＋／－ 단추
function zoomBy(factor: number): void {
  zoom?.zoomBy(factor)
}

// 평면 ↔ 지구본 전환
function setMode(next: MapMode): void {
  if (mode.value === next) return
  mode.value = next
  userMovedGlobe = false
  // 확대·이동을 처음으로 되돌리고
  zoom?.reset()
  // 지구본이면 추적 위성을 바라보게 한 뒤 그립니다.
  followTracked(false)
  draw()
}

// 마우스 위치에서 가장 가까운 위성을 찾습니다.
function nearest(event: MouseEvent): PlacedSatellite | null {
  const box = canvas.value?.getBoundingClientRect()
  if (!box) return null
  // 화면 기준 좌표(clientX/Y)를 캔버스 기준 좌표로 바꿉니다.
  return nearestPoint(positions, event.clientX - box.left, event.clientY - box.top)
}

// 마우스를 움직일 때: 가까운 위성이 있으면 이름표를 띄우고 커서를 손가락 모양으로 바꿉니다.
function onPointerMove(event: MouseEvent): void {
  const hit = nearest(event)
  hovered.value = hit ? { name: hit.satellite.name, x: hit.x, y: hit.y } : null
  if (canvas.value) canvas.value.style.cursor = hit ? 'pointer' : 'grab'
}

// 클릭: 가까운 위성이 있으면 추적하도록 알립니다.
function onClick(event: MouseEvent): void {
  const hit = nearest(event)
  if (hit) emit('select', hit.satellite.noradId)
}

// 캔버스 크기가 바뀌면(창 크기 조절, 패널 열림 등) 크기를 기억하고 다시 그립니다.
useResizeObserver(canvas, (entries) => {
  const box = entries[0]?.contentRect
  if (!box) return
  size.value = { width: box.width, height: box.height }
  draw()
})

// 화면에 붙은 뒤 확대·끌기를 붙이고 처음 그립니다.
onMounted(() => {
  if (canvas.value) zoom = attachMapZoom(canvas.value, onZoom)
  draw()
})

// 임무 시계가 갈 때마다 다시 그립니다.
watch(
  () => clock.now,
  () => {
    // 회전 연출 중에는 연출이 알아서 그리므로 건너뜁니다.
    if (globeTurning) return
    // 지구본이고 사용자가 손대지 않았다면 추적 위성을 따라 돕니다.
    // 궤도 계산에 실패한 순간(trackedState가 null)에도 지도 자체는 계속 다시 그립니다.
    if (mode.value === 'globe' && !userMovedGlobe && trackedState.value) followTracked(false)
    else draw()
  },
)
// 추적 위성이 바뀌면 궤적 기억을 지우고 그 위성 쪽으로 돕니다.
watch(
  () => tracked?.noradId,
  () => {
    trackGeometry.clear()
    userMovedGlobe = false
    followTracked(true)
    draw()
  },
)
// 위성 목록(필터 결과)이나 관측지가 바뀌면 다시 그립니다.
watch(() => [satellites, observer.siteId], draw)
</script>

<template>
  <div class="map">
    <!-- 지도에서 위성을 누르는 것은 마우스용 지름길입니다. 키보드로는 옆의 위성 목록에서 같은 일을 할 수 있어(docs/DEVELOPMENT.md) 아래 린트 규칙을 이 줄에서만 끕니다. -->
    <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/mouse-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
    <canvas
      ref="canvas"
      class="map__canvas"
      role="img"
      :aria-label="summary"
      @mousemove="onPointerMove"
      @mouseleave="hovered = null"
      @click="onClick"
    />
    <!-- 추적 위성 표식: 번지는 원 두 개 + 가운데 점 + 이름표. 위치는 draw()가 transform으로 옮깁니다. -->
    <div ref="marker" class="map__marker" aria-hidden="true">
      <span class="map__pulse" />
      <span class="map__pulse map__pulse--late" />
      <span class="map__core" />
      <span class="map__callout">{{ tracked?.name }}</span>
    </div>
    <!-- 마우스가 가리키는 위성의 이름표 -->
    <p v-if="hovered" class="map__tip" aria-hidden="true" :style="{ transform: `translate(${hovered.x}px, ${hovered.y}px)` }">
      {{ hovered.name }}
    </p>

    <!-- 오른쪽 위 도구(모양 전환, 확대·축소)와 왼쪽 아래 범례 -->
    <MapTools :mode="mode" @mode="setMode" @zoom="zoomBy" />
    <MapLegend />
  </div>
</template>

<style scoped>
/* 지도 영역: 남는 공간을 채우고(flex: 1) 모눈 바탕(4rem 간격)을 깝니다. */
.map {
  position: relative;
  flex: 1;
  min-height: 22rem;
  overflow: hidden;
  background: var(--paper);
  background-image: linear-gradient(var(--line) 1px, transparent 1px), linear-gradient(90deg, var(--line) 1px, transparent 1px);
  background-size: 4rem 4rem;
}

/* 캔버스는 영역을 가득 채웁니다. 끌 수 있다는 뜻의 손 모양 커서 */
.map__canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  cursor: grab;
}

/* 누르고 있는 동안은 쥔 손 모양 */
.map__canvas:active {
  cursor: grabbing;
}

/* 추적 위성 표식의 기준점(왼쪽 위 모서리). 마우스 조작은 통과시켜(pointer-events: none) 아래 캔버스가 받게 합니다. */
.map__marker {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
  will-change: transform;
}

/* 가운데 점(10px 원을 기준점 중심에 오도록 −5px씩 당김) */
.map__core {
  position: absolute;
  top: -5px;
  left: -5px;
  width: 10px;
  height: 10px;
  background: var(--signal);
  border: 2px solid var(--ink);
  border-radius: 50%;
}

/* 번지는 원: 2.4초마다 작게 시작해 커지며 사라집니다. */
.map__pulse {
  position: absolute;
  top: -24px;
  left: -24px;
  width: 48px;
  height: 48px;
  border: 1px solid var(--signal);
  border-radius: 50%;
  animation: pulse 2.4s var(--ease-out) infinite;
}

/* 두 번째 원은 1.2초 늦게 시작해 번갈아 번집니다. */
.map__pulse--late {
  animation-delay: 1.2s;
}

/* 모션이 꺼져 있으면 번지는 원을 숨깁니다. */
[data-motion='off'] .map__pulse {
  display: none;
}

/* 번지는 연출 */
@keyframes pulse {
  from {
    transform: scale(0.15);
    opacity: 1;
  }

  to {
    transform: scale(1.2);
    opacity: 0;
  }
}

/* 추적 위성 이름표 */
.map__callout {
  position: absolute;
  top: -2rem;
  left: 0.875rem;
  padding: 0.0625rem 0.375rem;
  background: var(--signal);
  color: var(--on-signal);
  font: 600 0.6875rem var(--font-mono);
  white-space: nowrap;
}

/* 마우스가 가리키는 위성의 이름표 */
.map__tip {
  position: absolute;
  top: 0.75rem;
  left: 0.75rem;
  margin: 0;
  padding: 0.125rem 0.375rem;
  background: var(--ink);
  color: var(--paper);
  font: 500 0.6875rem var(--font-mono);
  white-space: nowrap;
  pointer-events: none;
}
</style>
