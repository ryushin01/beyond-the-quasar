<script setup lang="ts">
// 카탈로그의 3D 궤도 지구본입니다. 걸러 낸 위성들의 궤도 고리와 지금 위치를 three.js로 그립니다.
import { symSharpAdd, symSharpChevronLeft, symSharpChevronRight, symSharpRemove } from '@quasar/extras/material-symbols-sharp'
// useElementSize: 요소 크기를 반응형으로, useIntervalFn: 일정 간격 타이머, useMutationObserver: DOM 속성 변화 감시
import { useElementSize, useIntersectionObserver, useIntervalFn, useMutationObserver } from '@vueuse/core'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { ORBITS, countBy, earthRotation, orbitPath, scenePosition, toSatrec, type Satellite } from '@/entities/satellite'
import { useSatelliteFilter } from '@/features/filter-satellites'
// 모션 설정만 필요하므로 그 파일에서 바로 가져옵니다(@/shared/motion 전체를 거치면 GSAP·Lenis까지 이 묶음에 딸려 옴).
import { useMotionPreference } from '@/shared/motion/preference'

// 타입만 가져옵니다(import type). 실제 코드는 아래 onMounted에서 늦게 불러옵니다.
import type { GlobeColors, GlobeOrbit, GlobeScene } from '../lib/scene'

const { satellites } = defineProps<{ satellites: Satellite[] }>()

const { t } = useI18n()
const store = useSatelliteFilter()
// enabled를 motion이라는 이름으로 꺼냅니다.
const { enabled: motion } = useMotionPreference()

// 캔버스를 감싼 틀과 캔버스
const frame = useTemplateRef<HTMLElement>('frame')
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const { width, height } = useElementSize(frame)
// three.js 장면. 큰 객체라 안쪽까지 반응형으로 만들지 않도록 shallowRef를 씁니다.
const scene = shallowRef<GlobeScene>()
// WebGL을 쓸 수 없는 환경인지
const unsupported = ref(false)
// 궤도 고리를 계산한 기준 시각
const now = ref(new Date())

// 필터를 적용한, 화면에 보일 위성들
const shown = computed(() => store.apply(satellites))

// 화면 낭독기용 요약에 쓸 개수들
const orbitCounts = computed(() => countBy(shown.value, (satellite) => satellite.orbit))
const militaryCount = computed(() => shown.value.filter((satellite) => satellite.category === 'military').length)
const summary = computed(() =>
  t('orbitGlobe.summary', {
    n: shown.value.length,
    mil: militaryCount.value,
    list: ORBITS.map((orbit) => `${orbit} ${orbitCounts.value.get(orbit) ?? 0}`).join(', '),
  }),
)

// 화면 테마의 CSS 변수에서 색을 읽습니다(WebGL은 CSS 변수를 직접 쓸 수 없음). 못 읽으면 기본색을 씁니다.
function readColors(): GlobeColors {
  const style = getComputedStyle(frame.value ?? document.documentElement)
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback
  return {
    line: read('--line-strong', '#888'),
    lineStrong: read('--ink', '#fff'),
    paper: read('--paper', '#000'),
    signal: read('--signal-text', '#1a3fe0'),
    alert: read('--alert', '#ffb224'),
  }
}

// [성능] 궤도 고리(위성마다 점 120개)는 필터가 바뀔 때만 다시 계산하고, 위성 위치만 시계에 맞춰 옮깁니다.
const paths = computed(
  () => new Map(shown.value.map((satellite) => [satellite.noradId, orbitPath(toSatrec(satellite.line1, satellite.line2), now.value)])),
)
// 보이는 위성의 "구성"이 바뀌면 기준 시각을 지금으로 맞춰 고리를 새로 그립니다.
// 번호들을 글자로 이어 붙여 비교하므로, 배열이 새로 만들어져도 내용이 같으면 반응하지 않습니다.
watch(
  () => shown.value.map((satellite) => satellite.noradId).join(),
  () => {
    now.value = new Date()
  },
)

// 장면에 넘길 궤도 목록
function orbits(): GlobeOrbit[] {
  return shown.value.map((satellite) => ({
    id: satellite.noradId,
    path: paths.value.get(satellite.noradId) ?? [],
    military: satellite.category === 'military',
  }))
}

// 매 초: 위성 위치와 지구 자전만 바꿉니다(궤도선은 그대로).
function move(date = new Date()): void {
  if (!scene.value) return
  scene.value.setPositions(
    new Map(shown.value.map((satellite) => [satellite.noradId, scenePosition(toSatrec(satellite.line1, satellite.line2), date)])),
  )
  scene.value.setEarthRotation(earthRotation(date))
}

// 궤도선까지 새로 그립니다.
function draw(): void {
  if (!scene.value) return
  scene.value.setOrbits(orbits())
  move()
}

// [성능] 화면 밖으로 스크롤되면 자동 회전과 위치 갱신을 멈춰, 보이지 않는 장면을 매 프레임 그리지 않습니다.
const inView = ref(true)
useIntersectionObserver(frame, ([entry]) => {
  inView.value = entry?.isIntersecting ?? true
})

// 1초 타이머. immediate: false → 만들 때는 멈춘 상태로 두고 아래에서 조건에 따라 켭니다.
const ticker = useIntervalFn(() => move(), 1000, { immediate: false })
// 모션 허용·장면 준비·화면 안 세 조건이 모두 맞을 때만 돌립니다.
// 동작 줄이기나 모션 정지 중에는 위성을 움직이지 않습니다(KWCAG 6.2.2).
watch(
  [motion, scene, inView],
  ([on, ready, visible]) => {
    ready?.setAutoRotate(on && visible)
    if (on && visible && ready) {
      // 멈춰 있던 사이 지난 시간만큼 위치를 바로 맞춘 뒤 타이머를 켭니다.
      move()
      ticker.resume()
    } else {
      ticker.pause()
    }
  },
  { immediate: true },
)
// 궤도가 바뀌거나 장면이 준비되면 그립니다.
watch([paths, scene], () => draw())
// 틀의 크기가 바뀌거나 장면이 준비되면 크기를 맞춥니다.
watch([width, height, scene], ([w, h, ready]) => ready?.resize(w, h))

// 밝은·어두운 테마를 바꾸면(<html data-theme>) 선 색도 따라 바꿉니다.
useMutationObserver(document.documentElement, () => scene.value?.setColors(readColors()), {
  attributes: true,
  attributeFilter: ['data-theme'],
})

// three.js를 내려받는 사이에 화면을 떠났는지 기억합니다. 떠났다면 받은 뒤에도 장면을 만들지 않습니다.
let unmounted = false
onMounted(async () => {
  if (!canvas.value) return
  try {
    // 동적 import: three.js(큰 라이브러리)를 이 보기를 열 때만 내려받습니다. 첫 화면 번들이 가벼워집니다.
    const { createGlobeScene } = await import('../lib/scene')
    // await 사이에 상황이 바뀌었을 수 있으니 다시 확인합니다.
    if (unmounted || !canvas.value) return
    scene.value = createGlobeScene(canvas.value, readColors())
  } catch {
    // WebGL을 쓸 수 없는 브라우저에서는 안내 글을 보여 줍니다. 같은 정보는 글 요약과 궤도 분포도로 볼 수 있습니다.
    unsupported.value = true
  }
})
onBeforeUnmount(() => {
  unmounted = true
  scene.value?.dispose()
})
</script>

<template>
  <figure class="globe">
    <figcaption class="sr-only">{{ summary }}</figcaption>
    <div ref="frame" class="globe__frame">
      <!-- v-show: 요소는 그대로 두고 숨기기만 합니다(캔버스를 없앴다 만들면 WebGL 문맥이 사라짐). -->
      <canvas v-show="!unsupported" ref="canvas" class="globe__canvas" role="img" :aria-label="summary" />
      <p v-if="unsupported" class="globe__fallback">{{ t('orbitGlobe.unsupported') }}</p>
      <!-- 키보드로도 돌리고 확대할 수 있게 단추를 둡니다(끌기·휠의 대안). 장면이 준비되기 전에는 꺼 둡니다. -->
      <div class="globe__tools" role="group" :aria-label="t('orbitGlobe.tools')">
        <button
          type="button"
          class="globe__btn"
          :aria-label="t('orbitGlobe.rotateLeft')"
          :disabled="!scene"
          @click="scene?.rotate(-Math.PI / 8)"
        >
          <q-icon :name="symSharpChevronLeft" size="1.125rem" />
        </button>
        <button
          type="button"
          class="globe__btn"
          :aria-label="t('orbitGlobe.rotateRight')"
          :disabled="!scene"
          @click="scene?.rotate(Math.PI / 8)"
        >
          <q-icon :name="symSharpChevronRight" size="1.125rem" />
        </button>
        <button type="button" class="globe__btn" :aria-label="t('orbitGlobe.zoomIn')" :disabled="!scene" @click="scene?.zoom(1 / 1.3)">
          <q-icon :name="symSharpAdd" size="1.125rem" />
        </button>
        <button type="button" class="globe__btn" :aria-label="t('orbitGlobe.zoomOut')" :disabled="!scene" @click="scene?.zoom(1.3)">
          <q-icon :name="symSharpRemove" size="1.125rem" />
        </button>
      </div>
    </div>
    <div class="globe__legend">
      <span><i class="globe__key globe__key--mil" aria-hidden="true" />{{ t('control.legendMilitary') }}</span>
      <span><i class="globe__key" aria-hidden="true" />{{ t('control.legendOther') }}</span>
      <span class="globe__hint">{{ t('orbitGlobe.hint') }}</span>
    </div>
  </figure>
</template>

<style scoped>
/* figure의 기본 바깥 여백 지우기 */
.globe {
  margin: 0;
}

/* 3D 보기의 틀: 화면 높이에 따라 22~36rem */
.globe__frame {
  position: relative;
  height: clamp(22rem, 62vh, 36rem);
  border: 1px solid var(--line);
}

/* 캔버스는 틀을 가득 채웁니다. touch-action: none → 터치 끌기를 브라우저 스크롤 대신 지구본 회전에 씁니다. */
.globe__canvas {
  display: block;
  width: 100%;
  height: 100%;
  cursor: grab;
  touch-action: none;
}

/* 끄는 동안은 쥔 손 모양 */
.globe__canvas:active {
  cursor: grabbing;
}

/* WebGL을 못 쓸 때의 안내 글(가운데) */
.globe__fallback {
  display: grid;
  place-items: center;
  height: 100%;
  margin: 0;
  padding: 1rem;
  color: var(--muted);
  text-align: center;
}

/* 오른쪽 위 단추 묶음 */
.globe__tools {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  display: flex;
  border: 1px solid var(--line-strong);
  background: var(--paper);
}

/* 단추(2.5rem) */
.globe__btn {
  display: inline-grid;
  place-items: center;
  min-width: 2.5rem;
  height: 2.5rem;
  background: transparent;
  border: 0;
  color: var(--ink);
  cursor: pointer;
}

/* 꺼진 단추 */
.globe__btn:disabled {
  color: var(--muted);
  cursor: default;
}

/* 호버 */
.globe__btn:hover:not(:disabled) {
  background: var(--raised);
}

/* 범례와 안내 */
.globe__legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1rem;
  margin-top: 0.75rem;
  font-size: 0.8125rem;
}

/* 기호와 글자를 한 줄로 */
.globe__legend > span {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
}

/* 기호: 기본은 신호색 원 */
.globe__key {
  display: inline-block;
  width: 0.625rem;
  height: 0.625rem;
  background: var(--signal-text);
  border-radius: 50%;
}

/* 군사 위성: 경고색 마름모 */
.globe__key--mil {
  background: var(--alert);
  border-radius: 0;
  transform: rotate(45deg);
}

/* 조작 안내(흐린 글자) */
.globe__hint {
  color: var(--muted);
}
</style>
