<script setup lang="ts">
// 홈 첫 화면의 배경입니다. WebGL 셰이더로 퀘이사를 그리고, 마우스 움직임과 스크롤 진행률에 반응합니다.
import { useEventListener, useResizeObserver } from '@vueuse/core'
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'

import { createFullscreenShader } from '@/shared/lib'
import { useMotionPreference, useVisibleFrameLoop } from '@/shared/motion'

import { FRAGMENT_SHADER, VERTEX_SHADER } from '../lib/shader'

// progress: 스크롤 진행률(0~1). 주지 않으면 0입니다.
const { progress = 0 } = defineProps<{ progress?: number }>()

// 셰이더에 넘기는 값(유니폼)의 이름들. as const로 고정하면 아래에서 이름 타입을 뽑아낼 수 있습니다.
const UNIFORMS = ['uResolution', 'uPointer', 'uPointerPower', 'uTime', 'uProgress'] as const
// 이름 → GPU 안의 위치 표. 이름을 타입으로 묶어 두면 오타가 타입 오류로 잡히고, 없는 이름을 꺼낼 일도 없습니다.
type Uniforms = Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>

const { enabled } = useMotionPreference()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
// WebGL을 쓸 수 없는 환경인지(그러면 CSS 그라디언트로 대신함)
const unsupported = ref(false)
// 셰이더가 준비되어 그릴 수 있는 상태인지. WebGL 문맥을 잃으면 false가 됩니다.
const ready = ref(false)

// 아래는 그리기에만 쓰는 값이라 반응형으로 만들지 않습니다.
let gl: WebGLRenderingContext | null = null
let uniforms: Uniforms | null = null
// 시작 시각(셰이더의 uTime 기준)
let startedAt = 0
// 컴포넌트가 사라졌는지(사라진 뒤에 오는 문맥 이벤트를 무시)
let disposed = false
// 마우스 상태: (x, y)는 화면에 반영 중인 위치, (tx, ty)는 실제 위치(목표), power는 움직임의 세기
// 화면 오른쪽 가운데쯤(퀘이사가 있는 곳)에서 시작합니다.
const pointer = { x: 0.72, y: 0.5, tx: 0.72, ty: 0.5, power: 0 }

// WebGL 문맥을 얻고 셰이더를 준비합니다. 실패하면 false
function setup(): boolean {
  // antialias: false와 low-power: 배경 그림이라 화질보다 배터리를 아끼는 쪽을 고릅니다.
  gl = canvas.value?.getContext('webgl', { antialias: false, powerPreference: 'low-power' }) ?? null
  if (!gl) return false
  uniforms = createFullscreenShader(gl, VERTEX_SHADER, FRAGMENT_SHADER, UNIFORMS)
  return uniforms !== null
}

// 캔버스의 실제 픽셀 수를 화면 크기에 맞춥니다.
function resize(): void {
  if (!canvas.value || !gl) return
  // 고해상도 화면에서도 1.5배까지만(픽셀마다 계산하는 셰이더라 픽셀 수가 곧 비용)
  const scale = Math.min(window.devicePixelRatio || 1, 1.5)
  const width = Math.max(1, Math.round(canvas.value.clientWidth * scale))
  const height = Math.max(1, Math.round(canvas.value.clientHeight * scale))
  if (canvas.value.width !== width || canvas.value.height !== height) {
    canvas.value.width = width
    canvas.value.height = height
    // 그릴 영역을 새 크기로 알려 줍니다.
    gl.viewport(0, 0, width, height)
    // 크기를 바꾸면 캔버스가 지워지므로 바로 한 장 그립니다.
    drawFrame(performance.now())
  }
}

// 한 프레임을 그립니다.
function drawFrame(now: number): void {
  if (!gl || !uniforms || !ready.value) return
  // 반영 위치가 실제 위치를 매 프레임 9%씩 따라갑니다(부드럽게 쫓아오는 느낌).
  pointer.x += (pointer.tx - pointer.x) * 0.09
  pointer.y += (pointer.ty - pointer.y) * 0.09
  // 움직임의 세기는 매 프레임 조금씩 줄어듭니다(마우스를 멈추면 모자이크가 서서히 사라짐).
  pointer.power *= 0.965
  // 값을 셰이더에 넘깁니다. uniform2f는 숫자 둘(vec2), uniform1f는 숫자 하나(float)
  gl.uniform2f(uniforms.uResolution, gl.drawingBufferWidth, gl.drawingBufferHeight)
  gl.uniform2f(uniforms.uPointer, pointer.x, pointer.y)
  gl.uniform1f(uniforms.uPointerPower, pointer.power)
  // 모션이 꺼져 있으면 시간을 12초로 고정해 보기 좋은 정지 화면을 그립니다.
  gl.uniform1f(uniforms.uTime, enabled.value ? (now - startedAt) / 1000 : 12)
  gl.uniform1f(uniforms.uProgress, progress)
  // 꼭짓점 3개(화면을 덮는 삼각형 하나)를 그립니다. 픽셀 색은 프래그먼트 셰이더가 정합니다.
  gl.drawArrays(gl.TRIANGLES, 0, 3)
}

// 화면에 보이고, 탭이 열려 있고, 모션이 허용되고, 준비가 끝났을 때만 매 프레임 그립니다. 아니면 정지 화면 한 장만 그립니다.
const loop = useVisibleFrameLoop(canvas, { onFrame: drawFrame, active: () => enabled.value && ready.value })

// 마우스가 움직일 때: 위치를 0~1로 바꿔 기억하고, 움직인 거리만큼 세기를 올립니다.
function onPointerMove(event: PointerEvent): void {
  if (!canvas.value) return
  const box = canvas.value.getBoundingClientRect()
  const x = (event.clientX - box.left) / box.width
  // WebGL 좌표는 아래가 0이라 세로를 뒤집습니다.
  const y = 1 - (event.clientY - box.top) / box.height
  pointer.power = Math.min(1, pointer.power + Math.hypot(x - pointer.tx, y - pointer.ty) * 2.4)
  pointer.tx = x
  pointer.ty = y
}

useResizeObserver(canvas, resize)
// 캔버스 위에 제목이 겹쳐 있어 캔버스가 아닌 window에서 마우스를 듣습니다.
useEventListener(window, 'pointermove', onPointerMove, { passive: true })

// 휴대폰에서 탭을 오래 숨기거나 GPU가 초기화되면 WebGL 문맥을 잃습니다.
// 기본 동작을 막아야(preventDefault) 브라우저가 나중에 문맥을 되돌려 줍니다.
useEventListener(canvas, 'webglcontextlost', (event: Event) => {
  if (disposed) return
  event.preventDefault()
  ready.value = false
})
// 문맥이 되돌아오면 셰이더를 다시 준비해 이어 그립니다(그러지 않으면 검은 화면으로 남음).
useEventListener(canvas, 'webglcontextrestored', () => {
  if (disposed) return
  if (!setup()) {
    unsupported.value = true
    return
  }
  ready.value = true
  // 모션이 꺼져 있으면 돌릴 조건이 그대로라 루프가 스스로 다시 정해지지 않습니다. 직접 불러 정지 화면이라도 한 장 그립니다.
  loop.play()
})

onMounted(() => {
  startedAt = performance.now()
  if (!setup()) {
    unsupported.value = true
    return
  }
  ready.value = true
  resize()
})

onBeforeUnmount(() => {
  disposed = true
  ready.value = false
  // WebGL 문맥은 브라우저당 개수 제한이 있습니다. 화면을 오갈 때마다 쌓이지 않게 바로 돌려줍니다.
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  gl = null
  uniforms = null
})
</script>

<template>
  <div class="field" aria-hidden="true">
    <!-- 장식용 배경이라 낭독기에서 숨깁니다(위 aria-hidden). v-show: 캔버스를 없애지 않고 숨기기만 합니다. -->
    <canvas v-show="!unsupported" ref="canvas" class="field__canvas" />
    <!-- WebGL을 못 쓰면 CSS 그라디언트로 비슷한 그림을 보여 줍니다. -->
    <div v-if="unsupported" class="field__fallback" />
  </div>
</template>

<style scoped>
/* 부모(첫 화면)를 가득 채우는 검은 배경 */
.field {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: #000;
}

/* 캔버스는 배경을 가득 채웁니다. */
.field__canvas {
  display: block;
  width: 100%;
  height: 100%;
}

/* 대신 그림: 가로로 긴 파란 타원(원반)과 가운데 흰 점(중심핵) */
.field__fallback {
  width: 100%;
  height: 100%;
  background:
    radial-gradient(ellipse 45% 12% at 68% 50%, #1a3fe0, transparent 70%), radial-gradient(circle at 68% 50%, #fff 0, transparent 6%);
}
</style>
