<script setup lang="ts">
// 커밋 은하수의 3D 그림입니다. 저장소마다 행성계 하나를 그리고, 누르면 그 행성계로 다가갑니다.
// 3D 장면(three.js)은 무거워서 이 컴포넌트가 화면에 붙은 뒤에 따로 받습니다. 받는 동안과 WebGL이 없는 환경에서도
// 옆의 목록(페이지가 그림)으로 같은 내용을 볼 수 있으므로, 이 그림은 "보조 표현"입니다.
import { symSharpAdd, symSharpChevronLeft, symSharpChevronRight, symSharpRemove } from '@quasar/extras/material-symbols-sharp'
import { useElementSize, useIntersectionObserver, useMutationObserver } from '@vueuse/core'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { galaxyPosition, groupOf, layoutSystem, summarizeGalaxy, type RepoSystem } from '@/entities/commit'
import { useMotionPreference } from '@/shared/motion/preference'

// 타입만 가져옵니다(import type은 코드를 번들에 넣지 않으므로 three.js가 딸려 오지 않음).
import type { GalaxyBody, GalaxyColors, GalaxyScene } from '../lib/scene'

// systems: 그릴 저장소들
const { systems } = defineProps<{ systems: RepoSystem[] }>()
// 고른 행성계의 번호(없으면 null). 부모와 양쪽으로 묶입니다(v-model:selected).
const selected = defineModel<number | null>('selected', { default: null })

const { t } = useI18n()
const { enabled: motion } = useMotionPreference()

const frame = useTemplateRef<HTMLElement>('frame')
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
// 틀의 크기가 바뀌면 장면도 다시 맞춥니다.
const { width, height } = useElementSize(frame)
// three.js 장면. 안쪽까지 반응형으로 만들 필요가 없어 shallowRef를 씁니다(깊게 감시하면 느려짐).
const scene = shallowRef<GalaxyScene>()
// WebGL을 쓸 수 없는 환경인지
const unsupported = ref(false)

// 그림을 글로 요약한 문장(화면 낭독기용, 그림을 못 보는 환경의 대안)
const summary = computed(() => {
  const total = summarizeGalaxy(systems)
  return t('galaxy.summary', { systems: total.systems, commits: total.commits, branches: total.branches })
})

// 저장소 자료를 장면이 그릴 값으로 바꿉니다(자리 계산은 entities/commit의 순수 함수).
const bodies = computed<GalaxyBody[]>(() =>
  systems.map((system, index) => {
    const layout = layoutSystem(system)
    return {
      center: galaxyPosition(index, systems.length),
      positions: layout.positions,
      groups: system.commits.map((row) => groupOf(row[1])),
      merges: system.commits.map((row) => row[3] === 1),
      mainline: layout.mainline,
      arcs: layout.arcs,
    }
  }),
)

// 테마의 CSS 변수에서 색을 읽습니다. 틀은 늘 어두운 구역(.scope-dark)이라 밝은 테마에서도 밤하늘 색이 나옵니다.
function readColors(): GalaxyColors {
  const style = getComputedStyle(frame.value ?? document.documentElement)
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback
  return {
    ink: read('--ink', '#fff'),
    muted: read('--muted', '#a3a3a3'),
    signal: read('--signal-text', '#5b7cff'),
    alert: read('--alert', '#ffb224'),
  }
}

// 화면에 보이는지. 보이지 않으면 자동 회전을 멈춰 쓸데없이 그리지 않습니다.
const inView = ref(true)
useIntersectionObserver(frame, ([entry]) => {
  inView.value = entry?.isIntersecting ?? true
})

// 자료가 바뀌면 다시 그립니다. 장면이 준비된 직후에도 한 번 돕니다.
watch([bodies, scene], ([next, ready]) => ready?.setBodies(next))
watch([width, height, scene], ([w, h, ready]) => ready?.resize(w, h))
// 자동 회전: 모션이 켜져 있고, 화면에 보이고, 고른 행성계가 없을 때만(들여다보는 동안에는 가만히)
watch([motion, inView, selected, scene], ([on, visible, index, ready]) => ready?.setAutoRotate(on && visible && index === null), {
  immediate: true,
})
// 고른 행성계가 바뀌면 그쪽으로 다가갑니다. 모션을 껐으면 움직임 없이 바로 옮깁니다.
watch([selected, scene], ([index, ready]) => ready?.focus(index, motion.value))
// 테마가 바뀌면 색을 다시 읽습니다.
useMutationObserver(document.documentElement, () => scene.value?.setColors(readColors()), {
  attributes: true,
  attributeFilter: ['data-theme'],
})

// 누른 것인지 끈 것인지 가립니다. 끌어서 돌린 뒤 손을 뗐을 때 행성계가 골라지지 않게, 누른 자리에서 거의 움직이지 않았을 때만 고릅니다.
const CLICK_SLOP = 5
let pressed: { x: number; y: number } | null = null
function onPointerDown(event: PointerEvent): void {
  pressed = { x: event.clientX, y: event.clientY }
}
function onPointerUp(event: PointerEvent): void {
  if (!pressed || !scene.value) return
  const moved = Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y)
  pressed = null
  if (moved > CLICK_SLOP) return
  // 가까운 행성계가 있으면 고르고, 빈 곳을 눌렀으면 그대로 둡니다.
  const index = scene.value.pick(event.clientX, event.clientY)
  if (index !== null) selected.value = index
}

// 장면 파일을 받는 사이에 화면을 떠났는지
let unmounted = false
onMounted(async () => {
  if (!canvas.value) return
  try {
    // 여기서 three.js가 든 조각을 받습니다.
    const { createGalaxyScene } = await import('../lib/scene')
    if (unmounted || !canvas.value) return
    scene.value = createGalaxyScene(canvas.value, readColors())
  } catch {
    // WebGL이 없거나 조각을 받지 못한 경우
    unsupported.value = true
  }
})
onBeforeUnmount(() => {
  unmounted = true
  scene.value?.dispose()
})
</script>

<template>
  <figure class="galaxy">
    <!-- 그림 설명(화면에는 보이지 않고 낭독기만 읽음) -->
    <figcaption class="sr-only">{{ summary }}</figcaption>
    <!-- scope-dark: 테마와 상관없이 늘 어두운 구역(우주) -->
    <div ref="frame" class="galaxy__frame scope-dark">
      <canvas
        v-show="!unsupported"
        ref="canvas"
        class="galaxy__canvas"
        role="img"
        :aria-label="summary"
        @pointerdown="onPointerDown"
        @pointerup="onPointerUp"
      />
      <p v-if="unsupported" class="galaxy__fallback">{{ t('galaxy.unsupported') }}</p>
      <!-- 포인터 없이도 같은 조작을 할 수 있는 단추들 -->
      <div class="galaxy__tools" role="group" :aria-label="t('galaxy.tools')">
        <button v-if="selected !== null" type="button" class="galaxy__btn galaxy__btn--text" @click="selected = null">
          {{ t('galaxy.reset') }}
        </button>
        <button
          type="button"
          class="galaxy__btn"
          :aria-label="t('orbitGlobe.rotateLeft')"
          :disabled="!scene"
          @click="scene?.rotate(-Math.PI / 8)"
        >
          <q-icon :name="symSharpChevronLeft" size="1.125rem" />
        </button>
        <button
          type="button"
          class="galaxy__btn"
          :aria-label="t('orbitGlobe.rotateRight')"
          :disabled="!scene"
          @click="scene?.rotate(Math.PI / 8)"
        >
          <q-icon :name="symSharpChevronRight" size="1.125rem" />
        </button>
        <button type="button" class="galaxy__btn" :aria-label="t('orbitGlobe.zoomIn')" :disabled="!scene" @click="scene?.zoom(1 / 1.3)">
          <q-icon :name="symSharpAdd" size="1.125rem" />
        </button>
        <button type="button" class="galaxy__btn" :aria-label="t('orbitGlobe.zoomOut')" :disabled="!scene" @click="scene?.zoom(1.3)">
          <q-icon :name="symSharpRemove" size="1.125rem" />
        </button>
      </div>
    </div>
    <!-- 범례: 색만으로 구분하지 않도록 글자를 함께 둡니다. -->
    <div class="galaxy__legend">
      <span><i class="galaxy__key galaxy__key--feat" aria-hidden="true" />{{ t('galaxy.kinds.feat') }}</span>
      <span><i class="galaxy__key galaxy__key--fix" aria-hidden="true" />{{ t('galaxy.kinds.fix') }}</span>
      <span><i class="galaxy__key galaxy__key--merge" aria-hidden="true" />{{ t('galaxy.kinds.merge') }}</span>
      <span><i class="galaxy__key galaxy__key--other" aria-hidden="true" />{{ t('galaxy.kinds.other') }}</span>
      <span class="galaxy__hint">{{ t('galaxy.hint') }}</span>
    </div>
  </figure>
</template>

<style scoped>
/* 그림 묶음 */
.galaxy {
  margin: 0;
}

/* 캔버스를 담는 틀: 늘 검은 우주. 높이는 화면 높이에 맞추되 너무 작거나 크지 않게 */
.galaxy__frame {
  position: relative;
  height: clamp(22rem, 64svh, 46rem);
  overflow: hidden;
  background: #000;
  color: var(--ink);
}

/* 캔버스: 틀을 꽉 채움. touch-action: none → 터치로 끌 때 페이지가 스크롤되지 않고 장면이 돕니다. */
.galaxy__canvas {
  display: block;
  width: 100%;
  height: 100%;
  cursor: grab;
  touch-action: none;
}

/* 끄는 동안의 커서 */
.galaxy__canvas:active {
  cursor: grabbing;
}

/* WebGL을 쓸 수 없을 때의 안내: 틀 가운데 */
.galaxy__fallback {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  margin: 0;
  padding: 2rem;
  color: var(--muted);
  text-align: center;
  line-height: 1.6;
}

/* 조작 단추 묶음: 오른쪽 위 */
.galaxy__tools {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  display: flex;
  gap: 1px;
  background: var(--line);
  border: 1px solid var(--line);
}

/* 단추 하나(누르는 크기 40px) */
.galaxy__btn {
  display: grid;
  place-items: center;
  min-width: 2.5rem;
  height: 2.5rem;
  padding: 0;
  border: 0;
  background: var(--paper);
  color: var(--ink);
  cursor: pointer;
}

/* 글자가 든 단추(전체 보기) */
.galaxy__btn--text {
  padding: 0 0.875rem;
  font: 500 0.75rem var(--font-mono);
}

/* 장면이 준비되기 전에는 흐리게 */
.galaxy__btn:disabled {
  opacity: 0.4;
  cursor: default;
}

/* 포인터를 올렸을 때(쓸 수 있는 단추만) */
.galaxy__btn:hover:not(:disabled) {
  background: var(--raised);
}

/* 범례 */
.galaxy__legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1.25rem;
  padding: 0.75rem 1rem;
  border-top: 1px solid var(--line);
  font: 500 0.75rem/1.5 var(--font-mono);
}

/* 범례의 색 점 */
.galaxy__key {
  display: inline-block;
  width: 0.5rem;
  height: 0.5rem;
  margin-right: 0.5rem;
  border-radius: 50%;
  background: var(--muted);
}

.galaxy__key--feat {
  background: var(--signal);
}

.galaxy__key--fix {
  background: var(--alert);
}

/* 병합은 글자색(어두운 테마에서 흰색)에 테두리를 둘러 밝은 테마에서도 보이게 */
.galaxy__key--merge {
  border: 1px solid var(--ink);
  background: var(--paper);
}

/* 조작 안내는 줄 끝으로 */
.galaxy__hint {
  margin-left: auto;
  color: var(--muted);
}

/* 좁은 화면: 캔버스 위에서는 손가락으로 끌면 장면이 돌고 페이지는 스크롤되지 않으므로,
   틀을 낮춰 위아래에 페이지를 스크롤할 자리를 남깁니다. */
@media (width < 900px) {
  .galaxy__frame {
    height: clamp(20rem, 52svh, 30rem);
  }
}
</style>
