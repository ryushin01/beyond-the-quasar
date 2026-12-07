<script setup lang="ts">
// 홈의 "두 축" 구역입니다. 가운데 점묘 지구본에 지금 위성들의 위치를 찍고, 양옆에 "관제"와 "관측" 두 낱말을 둡니다.
// 스크롤하면 지구본이 대전 쪽으로 돌아오며 커지고, 양옆 낱말이 모입니다.
// useElementVisibility: 요소가 화면에 보이는지 알려 주는 반응형 값
import { useElementVisibility, useResizeObserver } from '@vueuse/core'
import { geoEquirectangular, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import landTopology from 'world-atlas/land-110m.json'

import { useMissionClock } from '@/entities/clock'
import { SITES } from '@/entities/observer'
import { stateAt, toSatrec, type Satellite } from '@/entities/satellite'
import { gsap, useGsapContext } from '@/shared/motion'

import { landDots, projectToView } from '../lib/globe'

const { satellites } = defineProps<{ satellites: Satellite[] }>()

const { t } = useI18n()
const clock = useMissionClock()

const root = useTemplateRef<HTMLElement>('root')
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
// 구역이 화면에 보일 때만 그립니다.
const visible = useElementVisibility(root)

// 지상국: 대전
const STATION = SITES[0]!
// 지구본의 "기본 시점": 연출이 끝난 모습이자 모션을 껐을 때의 모습입니다. 대전의 경도에서 북위 24°쯤을 바라봅니다.
const HOME_VIEW = { longitude: STATION.longitude, latitude: 24 }
// 지금 시점. GSAP이 이 객체의 숫자를 바꿔 지구본을 돌립니다(화면에 직접 보이는 값이 아니라 일반 객체).
const view = { ...HOME_VIEW }

// 범례에 보일 개수
const militaryCount = computed(() => satellites.filter((item) => item.category === 'military').length)
const otherCount = computed(() => satellites.length - militaryCount.value)

// 위성마다의 계산용 레코드. 목록이 바뀔 때만 다시 만듭니다.
const satrecs = computed(() =>
  satellites.map((item) => ({ military: item.category === 'military', satrec: toSatrec(item.line1, item.line2) })),
)
// 임무 시각을 초로 줄인 값(위성 위치는 1초에 한 번만 다시 계산)
const second = computed(() => Math.floor(clock.now.getTime() / 1000))

// 아래는 그리기에만 쓰는 값이라 반응형으로 만들지 않습니다.
// 육지 점 목록(처음 그릴 때 한 번 만듦)
let dots: [number, number][] | null = null
// 위성들의 지금 위치와, 그것을 계산한 초
let positions: { longitude: number; latitude: number; military: boolean }[] = []
let positionsAt = -1
// 예약한 프레임 번호
let frame = 0
// [성능] 색은 테마가 바뀔 때만 다시 읽습니다. 스크롤 연출 중에는 초당 60번 그리는데,
// getComputedStyle은 스타일 계산을 일으키는 비싼 호출이라 매번 부르지 않습니다.
let colors: { signal: string; signalText: string; alert: string } | null = null
let colorsTheme: string | undefined

// 육지 점 목록을 만듭니다.
// [성능] "이 좌표가 육지인가"를 점마다 다각형으로 검사하면 느립니다. 세계 지도를 보이지 않는 작은 캔버스에 한 번 그려 두고,
// 그 픽셀이 칠해졌는지만 보면 훨씬 빠릅니다.
function buildDots(): [number, number][] {
  const width = 720
  const height = 360
  // 화면에 붙이지 않는 캔버스(오프스크린)
  const offscreen = document.createElement('canvas')
  offscreen.width = width
  offscreen.height = height
  // willReadFrequently: 픽셀을 읽어 올 것임을 알려 브라우저가 읽기 빠른 방식으로 준비하게 합니다.
  const context2d = offscreen.getContext('2d', { willReadFrequently: true })
  if (!context2d) return []
  const topology = landTopology as unknown as Topology<{ land: GeometryCollection }>
  // 등장방형 투영: 경도를 그대로 x로, 위도를 그대로 y로 펴는 가장 단순한 세계 지도
  const projection = geoEquirectangular()
    .translate([width / 2, height / 2])
    .scale(width / (2 * Math.PI))
  context2d.beginPath()
  geoPath(projection, context2d)(feature(topology, topology.objects.land))
  context2d.fill()
  // 모든 픽셀의 [빨강, 초록, 파랑, 불투명도]가 한 줄로 이어진 배열
  const pixels = context2d.getImageData(0, 0, width, height).data
  return landDots((longitude, latitude) => {
    // 경도·위도를 픽셀 좌표로
    const x = Math.min(width - 1, Math.floor(((longitude + 180) / 360) * width))
    const y = Math.min(height - 1, Math.floor(((90 - latitude) / 180) * height))
    // 그 픽셀의 불투명도(4번째 값)가 절반을 넘으면 육지입니다.
    return pixels[(y * width + x) * 4 + 3]! > 128
  })
}

// 위성들의 위치를 다시 계산합니다. 같은 초에는 되풀이하지 않습니다.
function updatePositions(): void {
  if (positionsAt === second.value) return
  positionsAt = second.value
  // flatMap: 위치를 계산하지 못한 위성은 빈 배열을 돌려줘 자연스럽게 빠집니다.
  positions = satrecs.value.flatMap(({ military, satrec }) => {
    const state = stateAt(satrec, clock.now)
    return state ? [{ longitude: state.longitude, latitude: state.latitude, military }] : []
  })
}

// 지구본 한 장을 그립니다.
function draw(): void {
  frame = 0
  const element = canvas.value
  const context2d = element?.getContext('2d')
  // 요소가 없거나 화면 밖이면 그리지 않습니다.
  if (!element || !context2d || !visible.value) return

  // 고해상도 화면 대응(최대 2배). 캔버스는 정사각형입니다.
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const size = element.clientWidth
  if (!size) return
  if (element.width !== Math.round(size * ratio)) {
    element.width = element.height = Math.round(size * ratio)
  }
  context2d.setTransform(ratio, 0, 0, ratio, 0, 0)
  context2d.clearRect(0, 0, size, size)

  const center = size / 2
  // 지구 반지름: 가장자리에 대기 빛이 번질 자리를 남겨 둡니다.
  const radius = size / 2.5
  // 테마가 바뀌었을 때만 CSS 변수에서 색을 다시 읽습니다(|| 뒤는 변수를 못 읽었을 때의 기본색).
  const theme = document.documentElement.dataset.theme
  if (!colors || colorsTheme !== theme) {
    const style = getComputedStyle(element)
    colors = {
      signal: style.getPropertyValue('--signal').trim() || '#1a3fe0',
      signalText: style.getPropertyValue('--signal-text').trim() || '#1a3fe0',
      alert: style.getPropertyValue('--alert').trim() || '#ffb224',
    }
    colorsTheme = theme
  }
  const { signal, signalText, alert } = colors

  // ① 대기 빛: 지구 가장자리에서 바깥으로 옅어지는 방사형 그라디언트
  const glow = context2d.createRadialGradient(center, center, radius * 0.92, center, center, size / 2)
  glow.addColorStop(0, signal)
  glow.addColorStop(1, 'transparent')
  context2d.globalAlpha = 0.5
  context2d.fillStyle = glow
  context2d.fillRect(0, 0, size, size)
  context2d.globalAlpha = 1

  // ② 지구 원판(어두운 바탕)
  context2d.beginPath()
  context2d.arc(center, center, radius, 0, Math.PI * 2)
  context2d.fillStyle = '#050507'
  context2d.fill()

  // ③ 육지 점묘. ??= 는 "비어 있을 때만 넣는다"는 뜻으로, 처음 한 번만 점 목록을 만듭니다.
  dots ??= buildDots()
  const dotSize = Math.max(1, size / 420)
  context2d.fillStyle = '#fff'
  for (const [longitude, latitude] of dots) {
    const point = projectToView(longitude, latitude, view)
    // 뒤쪽 반구의 점은 건너뜁니다.
    if (point.z <= 0) continue
    // 가운데(z가 1)에 가까울수록 진하게 → 구의 입체감
    context2d.globalAlpha = 0.14 + 0.5 * point.z
    // 화면 y는 아래로 커지므로 부호를 뒤집습니다.
    context2d.fillRect(center + point.x * radius, center - point.y * radius, dotSize, dotSize)
  }
  context2d.globalAlpha = 1

  // ④ 지구 테두리
  context2d.beginPath()
  context2d.arc(center, center, radius, 0, Math.PI * 2)
  context2d.strokeStyle = signalText
  context2d.lineWidth = 1
  context2d.stroke()

  // ⑤ 위성: 군사는 마름모(경고색), 나머지는 원(신호색). 색만이 아니라 모양으로도 구분합니다.
  updatePositions()
  const mark = Math.max(2.5, size / 170)
  for (const item of positions) {
    const point = projectToView(item.longitude, item.latitude, view)
    if (point.z <= 0) continue
    const x = center + point.x * radius
    const y = center - point.y * radius
    context2d.beginPath()
    if (item.military) {
      context2d.moveTo(x, y - mark * 1.3)
      context2d.lineTo(x + mark * 1.3, y)
      context2d.lineTo(x, y + mark * 1.3)
      context2d.lineTo(x - mark * 1.3, y)
      context2d.closePath()
      context2d.fillStyle = alert
    } else {
      context2d.arc(x, y, mark * 0.8, 0, Math.PI * 2)
      context2d.fillStyle = signalText
    }
    context2d.fill()
  }

  // ⑥ 지상국(대전): 흰 네모 테두리
  const station = projectToView(STATION.longitude, STATION.latitude, view)
  if (station.z > 0) {
    context2d.strokeStyle = '#fff'
    context2d.lineWidth = 1.5
    context2d.strokeRect(center + station.x * radius - mark * 1.5, center - station.y * radius - mark * 1.5, mark * 3, mark * 3)
  }
}

// 다음 프레임에 그리도록 예약합니다. 한 프레임에 여러 번 불려도 한 번만 그립니다.
function requestDraw(): void {
  if (!frame) frame = requestAnimationFrame(draw)
}

// 스크롤 연출. 화면을 붙잡는(pin) 구역이라 만든 뒤 ScrollTrigger 위치를 다시 계산합니다(refresh).
useGsapContext(
  root,
  () => {
    // gsap.matchMedia: 화면 폭 조건마다 다른 연출을 만들고, 조건이 바뀌면 알아서 되돌리고 다시 만듭니다.
    const media = gsap.matchMedia()
    // 넓은 화면에서는 구역을 붙잡고 연출하고, 좁은 화면에서는 스크롤을 막지 않고 지나가는 동안 움직입니다.
    media.add({ wide: '(min-width: 900px)', narrow: '(max-width: 899px)' }, (self) => {
      const wide = self.conditions?.wide
      const timeline = gsap.timeline({
        scrollTrigger: wide
          ? { trigger: root.value, start: 'top top', end: '+=140%', pin: true, scrub: 0.5 }
          : { trigger: root.value, start: 'top bottom', end: 'center center', scrub: 0.5 },
      })
      timeline
        // 지구본 시점: 서쪽으로 150° 돌아간 곳에서 기본 시점으로 돌아옵니다. 숫자가 바뀔 때마다 다시 그립니다.
        .fromTo(
          view,
          { longitude: HOME_VIEW.longitude - 150, latitude: 4 },
          { ...HOME_VIEW, duration: 1, ease: 'power2.out', onUpdate: requestDraw },
          0,
        )
        // 지구본이 조금 작은 상태에서 제 크기로
        .fromTo('.axes__globe', { scale: 0.72 }, { scale: 1, duration: 1, ease: 'power2.out' }, 0)
        // 왼쪽 낱말이 바깥에서 들어옵니다.
        .fromTo(
          '.axes__side--start',
          { xPercent: wide ? -70 : -30, autoAlpha: 0.2 },
          { xPercent: 0, autoAlpha: 1, duration: 0.8, ease: 'power3.out' },
          0,
        )
        // 오른쪽 낱말도 바깥에서 들어옵니다.
        .fromTo(
          '.axes__side--end',
          { xPercent: wide ? 70 : 30, autoAlpha: 0.2 },
          { xPercent: 0, autoAlpha: 1, duration: 0.8, ease: 'power3.out' },
          0,
        )
        // 다 모인 모습을 잠시 보여 주는 쉼
        .to({}, { duration: 0.25 })
    })
  },
  {
    // 연출을 만들기 전에(모션이 꺼져 있을 때도) 기본 시점으로 되돌려 한 장 그립니다.
    before: () => {
      Object.assign(view, HOME_VIEW)
      requestDraw()
    },
    refresh: true,
  },
)

// 캔버스 크기가 바뀌면 다시 그립니다.
useResizeObserver(canvas, requestDraw)
// 1초가 지나거나, 화면에 들어오거나, 위성 목록이 바뀌면 다시 그립니다.
watch([second, visible, satrecs], requestDraw)
// 위성 목록이 바뀌면 같은 초라도 위치를 다시 계산하게 합니다.
watch(satrecs, () => (positionsAt = -1))

// 이 구역이 있는 동안 임무 시계를 돌립니다.
onMounted(() => clock.start())
onBeforeUnmount(() => {
  clock.stop()
  cancelAnimationFrame(frame)
})
</script>

<template>
  <section ref="root" class="axes scope-dark" aria-labelledby="axes-title">
    <h2 id="axes-title" class="axes__title">{{ t('home.axesTitle') }}</h2>
    <div class="axes__stage">
      <div class="axes__side axes__side--start">
        <p class="axes__word">{{ t('home.axesControl') }}</p>
        <p class="axes__sub">{{ t('home.axesControlSub') }}</p>
      </div>
      <!-- 캔버스 그림은 화면 낭독기가 읽을 수 없으므로 role="img"와 요약 글(aria-label)을 줍니다. -->
      <canvas
        ref="canvas"
        class="axes__globe"
        role="img"
        :aria-label="t('home.axesGlobe', { total: satellites.length, military: militaryCount })"
      />
      <div class="axes__side axes__side--end">
        <p class="axes__word">{{ t('home.axesObserve') }}</p>
        <p class="axes__sub">{{ t('home.axesObserveSub') }}</p>
      </div>
    </div>
    <!-- 범례: 기호는 장식(aria-hidden), 글자가 뜻을 전합니다. -->
    <ul class="axes__legend">
      <li><span class="axes__mark axes__mark--military" aria-hidden="true" />{{ t('home.axesMilitary', { n: militaryCount }) }}</li>
      <li><span class="axes__mark axes__mark--other" aria-hidden="true" />{{ t('home.axesOther', { n: otherCount }) }}</li>
      <li><span class="axes__mark axes__mark--station" aria-hidden="true" />{{ t('home.axesStation') }}</li>
      <li class="axes__note">{{ t('home.axesNote') }}</li>
    </ul>
  </section>
</template>

<style scoped>
/* 구역: 화면 높이를 채우고 내용을 세로 가운데에. 위쪽은 머리글 높이만큼 비웁니다. */
.axes {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 1rem;
  min-height: 100svh;
  padding: calc(var(--chrome-height) + 1rem) var(--margin) 4.5rem;
  overflow: hidden;
  background: var(--paper);
  color: var(--ink);
}

/* 구역 제목(작은 고정폭 글자, 가운데) */
.axes__title {
  margin: 0;
  color: var(--muted);
  font: 500 0.8125rem var(--font-mono);
  text-align: center;
}

/* 무대: 낱말 | 지구본 | 낱말 세 칸 */
.axes__stage {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 0;
}

/* 지구본 캔버스: 정사각형. 화면 폭의 46%와 남는 높이 중 작은 쪽에 맞춥니다. */
.axes__globe {
  display: block;
  width: min(46vw, 100svh - var(--chrome-height) - 9rem);
  aspect-ratio: 1;
}

/* 오른쪽 낱말은 오른쪽 정렬 */
.axes__side--end {
  text-align: right;
}

/* 큰 낱말 */
.axes__word {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(2.5rem, 5.6vw, 6.5rem);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.03em;
  text-transform: uppercase;
}

/* 낱말 아래 설명 */
.axes__sub {
  margin: 0.75rem 0 0;
  color: var(--muted);
  font-size: 0.9375rem;
}

/* 범례 */
.axes__legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.25rem 1.25rem;
  margin: 0;
  padding: 0;
  color: var(--muted);
  font: 500 0.75rem var(--font-mono);
  list-style: none;
}

/* 기호와 글자를 한 줄로 */
.axes__legend li {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

/* 기호의 기본 크기 */
.axes__mark {
  width: 0.5625rem;
  height: 0.5625rem;
}

/* 군사 위성: 마름모 */
.axes__mark--military {
  background: var(--alert);
  transform: rotate(45deg);
}

/* 그 밖의 위성: 원 */
.axes__mark--other {
  background: var(--signal-text);
  border-radius: 50%;
}

/* 지상국: 흰 네모 테두리 */
.axes__mark--station {
  border: 1.5px solid #fff;
}

/* 좁은 화면: 낱말·지구본·낱말을 세로로 쌓습니다. */
@media (width <= 899px) {
  .axes__stage {
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    gap: 0.5rem;
  }

  .axes__side {
    width: 100%;
  }

  .axes__globe {
    width: min(88vw, 44svh);
  }
}
</style>
