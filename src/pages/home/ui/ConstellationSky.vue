<script setup lang="ts">
// 홈의 "오늘 밤 하늘" 구역입니다. 지금 이 관측지에서 보이는 별자리를 캔버스에 그리고, 가로로 끌어 둘러볼 수 있습니다.
import { useIntervalFn, useResizeObserver } from '@vueuse/core'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { useObserver } from '@/entities/observer'
import { upcomingSkyEvents, type SkyEvent } from '@/entities/sky'
import { formatUtc } from '@/shared/lib'
import { gsap, useMotionPreference, useVisibleFrameLoop } from '@/shared/motion'

import { createHeadingDrag } from '../lib/heading-drag'
import { paintSky, type LabelBox } from '../lib/sky-paint'
import { EMPTY_SKY, placeSky } from '../lib/sky-scene'
import { busiestHeading, viewScale } from '../lib/sky-view'
import SkyOverlay from './SkyOverlay.vue'

// 별 위치를 다시 계산하는 간격: 30초(하늘은 4분에 1°쯤 돌아 이 정도면 충분)
const RECOMPUTE_MS = 30_000
// 반짝임을 그리는 간격: 초당 24장
const TWINKLE_FRAME_MS = 1000 / 24
// 화면 위 글자의 자리를 다시 재는 간격
const RESERVED_REFRESH_MS = 500

const { t } = useI18n()
const { enabled } = useMotionPreference()
const observer = useObserver()

const root = useTemplateRef<HTMLElement>('root')
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
// 화면에 보일 시각(1초마다 갱신)
const now = ref(new Date())
// 바라보는 방위(도). 180은 남쪽
const heading = ref(180)
// 계산해 둔 하늘. 별 천여 개가 든 큰 객체라 안쪽까지 반응형으로 만들지 않습니다(shallowRef).
const sky = shallowRef(EMPTY_SKY)
// 다음 천문 현상(오버레이에 표시)
const nextEvent = ref<SkyEvent>()

// 아래는 그리기에만 쓰는 값이라 반응형으로 만들지 않습니다.
let context: CanvasRenderingContext2D | null = null
let width = 0
let height = 0
// 마지막으로 반짝임을 그린 시각
let lastFrame = 0
// 별자리선을 그려 나간 정도(0~1). GSAP이 이 숫자를 바꿉니다.
const reveal = { progress: 1 }
let revealTween: gsap.core.Tween | undefined
// 그려 나가는 연출을 이미 틀었는지
let revealed = false
// [성능] 화면 위 글자가 차지한 자리. 재려면 레이아웃을 읽어야 해서(getBoundingClientRect) 매 프레임 재지 않고 0.5초마다 다시 잽니다.
let reserved: LabelBox[] = []
let reservedAt = -Infinity

// 화면 낭독기용 요약: 관측지, 시각, 보이는 별자리 수와 이름
const summary = computed(() =>
  t('sky.summary', {
    site: t(`sites.${observer.siteId}`),
    time: formatUtc(now.value, true),
    count: sky.value.visibleNames.length,
    names: sky.value.visibleNames.join(', '),
  }),
)
// 동서남북 글자. 언어가 바뀔 때만 다시 만듭니다(매 프레임 번역 함수를 네 번씩 부르지 않게).
const compass = computed(() => ({
  north: t('observatory.north'),
  east: t('observatory.east'),
  south: t('observatory.south'),
  west: t('observatory.west'),
}))

// 그 시각의 하늘을 다시 계산합니다.
function recompute(date: Date): void {
  sky.value = placeSky(date, observer.site)
}

// 하늘 한 장을 그립니다.
function draw(time = 0): void {
  if (!context) return
  // 오래됐으면 화면 위 글자의 자리를 다시 잽니다.
  if (time - reservedAt > RESERVED_REFRESH_MS || time < reservedAt) {
    reserved = reservedBoxes()
    reservedAt = time
  }
  paintSky(context, sky.value, {
    view: { width, height, heading: heading.value },
    time,
    twinkle: enabled.value,
    reveal: reveal.progress,
    reserved,
    compass: compass.value,
  })
}

// 화면 위 글자(제목·시계·다음 현상)가 차지한 자리를 캔버스 좌표로 구합니다. 별 이름표가 그 위에 겹치지 않게 하려는 것입니다.
function reservedBoxes(): LabelBox[] {
  const area = root.value?.getBoundingClientRect()
  if (!area) return []
  return [...(root.value?.querySelectorAll('.sky__head, .sky__readout, .sky__end') ?? [])].map((element) => {
    const box = element.getBoundingClientRect()
    // 화면 기준 좌표에서 구역의 왼쪽 위를 빼 캔버스 기준으로 바꿉니다.
    return { left: box.left - area.left, right: box.right - area.left, top: box.top - area.top, bottom: box.bottom - area.top }
  })
}

// 캔버스 크기를 화면에 맞춥니다(고해상도 화면은 최대 2배).
function resize(): void {
  if (!canvas.value || !context) return
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  width = canvas.value.clientWidth
  height = canvas.value.clientHeight
  canvas.value.width = Math.max(1, Math.round(width * ratio))
  canvas.value.height = Math.max(1, Math.round(height * ratio))
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  // 크기가 바뀌면 글자의 자리도 달라지므로 바로 다시 재게 합니다.
  reservedAt = -Infinity
  draw(performance.now())
}

// 반짝임 프레임. 초당 24장이면 충분해 그 사이 프레임은 건너뜁니다(화면 주사율이 60~120Hz여도 일을 줄임).
function twinkle(time: number): void {
  if (time - lastFrame < TWINKLE_FRAME_MS) return
  lastFrame = time
  draw(time)
}

// 별자리선을 그려 나가는 연출(처음 화면에 들어올 때 한 번)
function playReveal(): void {
  if (revealed) return
  revealed = true
  if (!enabled.value) return
  revealTween = gsap.fromTo(reveal, { progress: 0 }, { progress: 1, duration: 2.6, ease: 'power2.inOut' })
}

// 30초마다: 별 위치를 다시 계산해 그립니다.
function refreshSky(): void {
  recompute(new Date())
  draw(performance.now())
}

// 처음 바라볼 방위: 별자리 점이 가장 많이 모인 쪽
function setInitialHeading(): void {
  heading.value = busiestHeading(sky.value.constellations.flatMap((item) => item.paths.flat()))
}

// 가로로 끌어 방위를 돌리는 핸들러들
const { onPointerDown, onPointerMove, onPointerEnd } = createHeadingDrag({
  target: canvas,
  heading,
  // 1px이 몇 도인지: 투영 배율(1라디안당 픽셀)의 역수를 도로 바꾸고, 스테레오 투영의 중심 확대율(2)로 나눕니다.
  degreesPerPixel: () => 180 / Math.PI / viewScale(width, height) / 2,
  onTurn: () => draw(performance.now()),
})

useResizeObserver(canvas, resize)
// 구역이 화면에 20% 이상 들어오고, 탭이 열려 있고, 모션이 허용될 때만 반짝임을 돌립니다. 아니면 정지 화면 한 장만 그립니다.
useVisibleFrameLoop(root, {
  onFrame: twinkle,
  onStill: draw,
  initiallyVisible: false,
  threshold: 0.2,
  // 처음 화면에 들어올 때 별자리선을 그려 나갑니다.
  onVisible: (visible) => {
    if (visible) playReveal()
  },
})

// 모션을 끄면 그려 나가던 별자리선을 끝까지 펼친 정지 화면으로 둡니다(루프를 멈추는 일은 useVisibleFrameLoop가 맡음).
watch(enabled, (value) => {
  if (value) return
  revealTween?.kill()
  reveal.progress = 1
  draw(performance.now())
})

// 관측지가 바뀌면 하늘을 다시 계산하고 방위도 새로 잡습니다.
watch(
  () => observer.siteId,
  () => {
    recompute(new Date())
    setInitialHeading()
    draw(performance.now())
  },
)

// 시계는 1초마다, 별 위치는 30초마다 갱신합니다. useIntervalFn은 컴포넌트가 사라지면 타이머를 알아서 지웁니다.
useIntervalFn(() => (now.value = new Date()), 1000)
useIntervalFn(refreshSky, RECOMPUTE_MS)

onMounted(() => {
  context = canvas.value?.getContext('2d') ?? null
  recompute(now.value)
  setInitialHeading()
  nextEvent.value = upcomingSkyEvents(now.value)[0]
  resize()
})

onBeforeUnmount(() => revealTween?.kill())
</script>

<template>
  <section ref="root" class="sky scope-dark" aria-labelledby="sky-title">
    <!-- 캔버스 그림은 낭독기가 읽을 수 없어 role="img"와 요약 글을 줍니다. 포인터 이벤트 넷으로 끌기를 처리합니다(pointercancel: 브라우저가 끌기를 가로챈 경우). -->
    <canvas
      ref="canvas"
      class="sky__canvas"
      role="img"
      :aria-label="summary"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerEnd"
      @pointercancel="onPointerEnd"
    />
    <!-- 캔버스 위에 겹치는 글자들(제목, 시계, 설명 패널, 다음 현상) -->
    <SkyOverlay :now="now" :visible-names="sky.visibleNames" :next-event="nextEvent" />
  </section>
</template>

<style scoped>
/* 구역: 화면 높이를 채우는 검은 하늘 */
.sky {
  position: relative;
  height: 100svh;
  min-height: 38rem;
  overflow: hidden;
  background: #000;
  color: #fff;
}

/* 캔버스: 구역을 가득 채웁니다. touch-action: pan-y → 세로 끌기는 페이지 스크롤에 맡기고 가로 끌기만 받습니다. */
.sky__canvas {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  cursor: grab;
  touch-action: pan-y;
  user-select: none;
}

/* 끄는 동안은 쥔 손 모양 */
.sky__canvas:active {
  cursor: grabbing;
}
</style>
