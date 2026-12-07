<script setup lang="ts">
// 화면 오른쪽 아래에 떠 있는 "컴포넌트 문서(Histoire) 열기" 단추입니다.
// 누르면 워프(초광속 이동) 연출을 보여 준 뒤 문서로 이동합니다. 모션이 꺼져 있으면 바로 이동합니다.
import { useEventListener } from '@vueuse/core'
import { nextTick, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import { HISTOIRE_URL } from '@/shared/config'
import { EASE, gsap, useMotionPreference } from '@/shared/motion'

import { createWarpField, isPlainClick, type WarpState } from '../lib/warp'

// href: 이동할 주소, navigate: 실제로 이동하는 함수(테스트에서 가짜로 바꿔 끼울 수 있게 prop으로 받음),
// besidePanel: 관제 화면처럼 오른쪽에 패널이 있을 때 단추 위치를 옮길지
// Vue 3.5: 구조 분해에서 = 로 기본값을 줍니다(예전의 withDefaults를 대신함).
const {
  href = HISTOIRE_URL,
  navigate = (url: string) => window.location.assign(url),
  besidePanel,
} = defineProps<{ href?: string; navigate?: (url: string) => void; besidePanel?: boolean }>()

// 전환 화면에 크게 보일 낱말과 셔터(세로 막대) 수
const WORD = 'HISTOIRE'
const SHUTTERS = 8

const { t } = useI18n()
const { enabled } = useMotionPreference()
// 단추(링크), 전환 화면, 워프를 그릴 캔버스
const launcher = useTemplateRef<HTMLAnchorElement>('launcher')
const overlay = useTemplateRef<HTMLElement>('overlay')
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
// 전환 연출 중인지(참이면 전환 화면을 그림)
const warping = ref(false)
// "JUMP 042%"의 숫자(세 자리)
const count = ref('000')
// 진행 중인 GSAP 타임라인(연출 묶음)
let timeline: gsap.core.Timeline | undefined

// 전환 연출을 만듭니다. origin은 단추의 가운데 좌표로, 여기서부터 원이 퍼져 나갑니다.
function buildTimeline(origin: { x: number; y: number }): gsap.core.Timeline {
  // 한 프레임을 그리는 함수(캔버스가 없으면 빈 함수)
  const draw = canvas.value ? createWarpField(canvas.value) : () => {}
  // GSAP이 시간에 따라 바꿔 줄 값들. 일반 객체도 GSAP으로 움직일 수 있습니다.
  const state: WarpState = { speed: 0.002, glow: 0 }
  const counter = { value: 0 }
  // q('.클래스'): 전환 화면 안에서만 요소를 찾는 선택 함수. v-if로 방금 그려진 뒤라 overlay는 반드시 있습니다(!).
  const q = gsap.utils.selector(overlay.value!)
  // 단추 위치를 중심으로 한 원 모양 clip-path
  const circle = (radius: string): string => `circle(${radius} at ${origin.x}px ${origin.y}px)`

  // 첫 순간부터 빛줄기가 보이도록 미리 24프레임을 그려 잔상을 쌓아 둡니다.
  for (let i = 0; i < 24; i += 1) draw({ speed: 0.012, glow: 0 })

  // 타임라인: 각 줄의 마지막 숫자가 "시작 시각(초)"입니다. 같은 시각이면 동시에 움직입니다.
  return (
    gsap
      // onUpdate: 타임라인이 진행될 때마다 워프를 한 프레임 그립니다. onComplete: 다 끝나면 문서로 이동합니다.
      .timeline({ onUpdate: () => draw(state), onComplete: () => navigate(href) })
      // 0초: 단추 자리에서 원이 퍼지며 전환 화면이 드러납니다.
      .fromTo(overlay.value!, { clipPath: circle('0vmax') }, { clipPath: circle('160vmax'), duration: 0.7, ease: EASE.inOut }, 0)
      // 0초: 단추가 살짝 줄어듭니다.
      .fromTo(launcher.value!, { scale: 1 }, { scale: 0.6, duration: 0.3, ease: EASE.soft }, 0)
      // 0초: 별이 점점 빨라집니다.
      .to(state, { speed: 0.075, duration: 1.45, ease: 'power3.in' }, 0)
      // 0.28초: 글자가 아래에서 한 자씩 올라오며 넓어집니다(stagger: 글자마다 0.035초씩 늦게).
      .fromTo(
        q('.warp__char'),
        { yPercent: 120, fontStretch: '62%' },
        { yPercent: 0, fontStretch: '125%', duration: 0.75, ease: EASE.out, stagger: 0.035 },
        0.28,
      )
      // 0.32초: 가로선이 가운데서 펼쳐집니다.
      .fromTo(q('.warp__line'), { scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: EASE.inOut }, 0.32)
      // 0.5초: 작은 글자가 나타납니다(autoAlpha: 투명도 + visibility를 함께 다룸).
      .fromTo(q('.warp__meta'), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: EASE.soft }, 0.5)
      // 0.45초: 숫자가 0에서 100까지 올라갑니다.
      .to(
        counter,
        {
          value: 100,
          duration: 1.05,
          ease: 'power2.in',
          onUpdate: () => (count.value = String(Math.round(counter.value)).padStart(3, '0')),
        },
        0.45,
      )
      // 0.55초: 제목이 다가오듯 커집니다.
      .to(q('.warp__title'), { scale: 1.45, duration: 1.1, ease: 'power2.in' }, 0.55)
      // 1.15초: 가운데 빛이 번집니다.
      .to(state, { glow: 1, duration: 0.55, ease: 'power2.in' }, 1.15)
      // 1.42초: 제목이 확 커지며 사라지고, 나머지 글자와 선도 사라집니다.
      .to(q('.warp__title'), { scale: 3.2, autoAlpha: 0, duration: 0.3, ease: 'power3.in' }, 1.42)
      .to(q('.warp__meta, .warp__line'), { autoAlpha: 0, duration: 0.2 }, 1.42)
      // 1.5초: 셔터가 가운데부터 차례로 올라와 화면을 덮습니다.
      .fromTo(
        q('.warp__shutter'),
        { scaleY: 0 },
        { scaleY: 1, duration: 0.42, ease: EASE.inOut, stagger: { each: 0.028, from: 'center' } },
        1.5,
      )
  )
}

// 단추를 눌렀을 때
async function onClick(event: MouseEvent): Promise<void> {
  // Ctrl·⌘ 클릭 등은 브라우저에 맡깁니다(새 탭으로 열기).
  if (!isPlainClick(event)) return
  // 링크의 기본 이동을 막고 우리가 직접 이동시킵니다.
  event.preventDefault()
  // 이미 연출 중이면 무시합니다(두 번 누름 방지).
  if (warping.value) return
  // 모션이 꺼져 있으면 연출 없이 바로 이동합니다.
  if (!enabled.value) {
    navigate(href)
    return
  }
  warping.value = true
  // 단추의 화면 위치(연출의 시작점)
  const box = launcher.value?.getBoundingClientRect()
  // warping이 참이 되어 전환 화면이 DOM에 그려질 때까지 기다립니다.
  await nextTick()
  try {
    timeline = buildTimeline({ x: (box?.left ?? 0) + (box?.width ?? 0) / 2, y: (box?.top ?? 0) + (box?.height ?? 0) / 2 })
  } catch {
    // 연출을 만들지 못해도 전환 화면에 갇히지 않게, 되돌리고 바로 문서로 이동합니다.
    reset()
    navigate(href)
  }
}

// 연출을 멈추고 처음 상태로 되돌립니다.
function reset(): void {
  timeline?.kill()
  timeline = undefined
  // GSAP이 단추에 넣은 scale 스타일을 지웁니다(요소가 없으면 빈 배열을 넘겨 아무 일도 하지 않음).
  gsap.set(launcher.value ?? [], { clearProps: 'scale' })
  warping.value = false
  count.value = '000'
}

// 문서를 보다가 브라우저 "뒤로 가기"로 돌아오면, 브라우저가 멈춘 화면을 그대로 되살릴 수 있습니다(bfcache).
// 그때 전환 화면이 남아 있지 않게 되돌립니다. persisted가 참이면 되살린 페이지입니다.
useEventListener(window, 'pageshow', (event: PageTransitionEvent) => {
  if (event.persisted) reset()
})

// 컴포넌트가 사라지기 전에 타임라인을 멈춥니다.
onBeforeUnmount(() => timeline?.kill())
</script>

<template>
  <!-- nav + aria-label: 화면 낭독기의 "탐색 영역" 목록에 이름과 함께 나옵니다. -->
  <nav :aria-label="t('histoire.landmark')">
    <!-- 진짜 링크(<a href>)라서 새 탭 열기·주소 복사 같은 브라우저 기능이 그대로 됩니다. -->
    <a
      ref="launcher"
      class="launcher scope-dark"
      :class="{ 'launcher--beside-panel': besidePanel }"
      :href="href"
      :aria-label="t('histoire.open')"
      @click="onClick"
    >
      <!-- 아래 셋은 장식이라 낭독기에서 숨깁니다(이름은 위 aria-label이 대신함). -->
      <span class="launcher__orbit" aria-hidden="true"><span class="launcher__moon" /></span>
      <span class="launcher__core" aria-hidden="true">H</span>
      <span class="launcher__label" aria-hidden="true">{{ t('histoire.label') }}</span>
    </a>
  </nav>

  <!-- 전환 화면: 연출 중에만 만들어집니다(v-if). 장식이라 낭독기에서 숨깁니다. -->
  <div v-if="warping" ref="overlay" class="warp scope-dark" aria-hidden="true">
    <canvas ref="canvas" class="warp__canvas" />
    <div class="warp__center">
      <p class="warp__meta">COMPONENT ARCHIVE</p>
      <p class="warp__title">
        <!-- 글자마다 "가림막(clip) 안의 글자(char)" 두 겹으로 감싸, 글자가 아래에서 올라오는 연출을 만듭니다. -->
        <span v-for="(char, index) in WORD" :key="index" class="warp__clip"
          ><span class="warp__char">{{ char }}</span></span
        >
      </p>
      <span class="warp__line" />
      <p class="warp__meta">JUMP {{ count }}%</p>
    </div>
    <div class="warp__shutters">
      <!-- v-for="index in 8": 숫자를 주면 1부터 그 수까지 반복합니다. -->
      <span v-for="index in SHUTTERS" :key="index" class="warp__shutter" />
    </div>
  </div>
</template>

<style scoped>
/* 떠 있는 단추: 화면 오른쪽 아래에 고정. 홈 진행 바와 이벤트 화면의 아래 띠를 피해 그 위에 둡니다
   (env(safe-area-inset-bottom): 휴대폰 아래쪽 홈 막대 영역). 신호색 빛을 두릅니다. */
.launcher {
  position: fixed;
  right: var(--margin);
  bottom: max(4.25rem, calc(env(safe-area-inset-bottom) + 3.5rem));
  z-index: 45;
  display: flex;
  align-items: center;
  height: 3.5rem;
  min-width: 3.5rem;
  background: #000;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  color: #fff;
  text-decoration: none;
  box-shadow: 0 0 1.75rem color-mix(in srgb, var(--signal) 40%, transparent);
  transition:
    box-shadow 0.4s ease,
    border-color 0.25s ease;
}

/* 마우스를 올리거나 키보드 초점이 오면 테두리와 빛을 강하게 */
.launcher:hover,
.launcher:focus-visible {
  border-color: var(--signal-text);
  box-shadow: 0 0 2.75rem color-mix(in srgb, var(--signal) 75%, transparent);
}

/* 둘레를 도는 궤도(원 테두리). 5초에 한 바퀴씩 끝없이 돕니다. */
.launcher__orbit {
  position: absolute;
  left: 0.3125rem;
  width: 2.75rem;
  height: 2.75rem;
  border: 1px solid color-mix(in srgb, var(--signal-text) 50%, transparent);
  border-radius: 50%;
  animation: launcher-spin 5s linear infinite;
}

/* 궤도 위의 작은 흰 점 */
.launcher__moon {
  position: absolute;
  top: -0.1875rem;
  left: calc(50% - 0.1875rem);
  width: 0.375rem;
  height: 0.375rem;
  border-radius: 50%;
  background: #fff;
}

/* 가운데 글자 H */
.launcher__core {
  display: grid;
  flex: none;
  place-items: center;
  width: 3.375rem;
  font: 800 1.125rem var(--font-display);
  font-stretch: 125%;
}

/* 이름표: 평소에는 폭 0으로 숨어 있다가 */
.launcher__label {
  max-width: 0;
  overflow: hidden;
  font: 600 0.8125rem var(--font-mono);
  white-space: nowrap;
  transition:
    max-width 0.5s var(--ease-out),
    padding 0.5s var(--ease-out);
}

/* 호버·초점 때 옆으로 펼쳐집니다. */
.launcher:hover .launcher__label,
.launcher:focus-visible .launcher__label {
  max-width: 7rem;
  padding-right: 1.25rem;
}

/* 관제 화면의 오른쪽 패널에는 탭이 있어, 넓은 화면에서는 단추를 지도 구역 안쪽으로 옮깁니다. */
@media (width >= 1100px) {
  .launcher--beside-panel {
    right: 24rem;
    bottom: 5.5rem;
  }
}

/* 한 바퀴 회전 */
@keyframes launcher-spin {
  to {
    transform: rotate(360deg);
  }
}

/* 전환 화면: 화면 전체를 덮는 어두운 층 */
.warp {
  position: fixed;
  inset: 0;
  z-index: 170;
  background: #00020c;
  color: #fff;
  overflow: hidden;
}

/* 워프 빛줄기를 그리는 캔버스(화면 가득) */
.warp__canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

/* 가운데 글자 묶음 */
.warp__center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  text-align: center;
}

/* 큰 제목. will-change로 브라우저에 "곧 변형된다"고 미리 알려 부드럽게 합니다. */
.warp__title {
  display: flex;
  margin: 0;
  font: 800 clamp(3rem, 15vw, 15rem) / 0.9 var(--font-display);
  font-stretch: 125%;
  will-change: transform;
}

/* 글자 가림막: 넘치는 부분을 잘라 글자가 아래에서 올라오는 것처럼 보이게 합니다. */
.warp__clip {
  display: block;
  overflow: hidden;
  padding-block: 0.04em;
}

/* 움직이는 글자(transform을 받으려면 block이어야 함) */
.warp__char {
  display: block;
}

/* 가로선 */
.warp__line {
  display: block;
  width: min(36rem, 76vw);
  height: 1px;
  background: var(--signal-text);
}

/* 작은 고정폭 글자. tabular-nums로 숫자가 바뀌어도 폭이 흔들리지 않습니다. */
.warp__meta {
  margin: 0;
  font: 500 0.875rem var(--font-mono);
  font-variant-numeric: tabular-nums;
}

/* 셔터 8칸 */
.warp__shutters {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: repeat(8, 1fr);
}

/* 셔터 하나: 평소에는 높이 0(scaleY(0))이고 아래에서 위로 자랍니다. margin-right: -1px은 칸 사이 틈을 메웁니다. */
.warp__shutter {
  margin-right: -1px;
  background: var(--signal);
  transform: scaleY(0);
  transform-origin: bottom;
}

/* 짝수 번째 셔터는 어두운 색(줄무늬) */
.warp__shutter:nth-child(even) {
  background: #00020c;
}
</style>
