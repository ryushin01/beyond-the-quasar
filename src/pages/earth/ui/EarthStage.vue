<script setup lang="ts">
import { useEventListener, useResizeObserver } from '@vueuse/core'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { createFullscreenShader } from '@/shared/lib'
import { useMotionPreference, useVisibleFrameLoop } from '@/shared/motion'

import { FRAGMENT_SHADER, VERTEX_SHADER } from '../lib/shader'

const props = withDefaults(defineProps<{ active?: number; allowSoftware?: boolean }>(), { active: 0, allowSoftware: false })

const UNIFORMS = ['uResolution', 'uTime', 'uFrom', 'uTo', 'uProgress'] as const
/** 장면이 블록 단위로 바뀌는 시간(참고 사이트의 전환과 같은 1.4초 안팎) */
const TRANSITION_MS = 1400
const STILL_TIME = 12
const TIME_WRAP_SECONDS = 3600
const SLOW_FRAME_MS = 34
const SAMPLE_FRAMES = 40
const MIN_QUALITY = 0.45
/** 이보다 느린 장이 나오면 바로 가장 낮은 해상도로 내립니다. */
const STALL_FRAME_MS = 120

const { enabled } = useMotionPreference()
const canvas = ref<HTMLCanvasElement>()
const unsupported = ref(false)
const ready = ref(false)

let gl: WebGLRenderingContext | null = null
let uniforms: Partial<Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>> = {}
let pendingDraw = 0
let startedAt = 0
let quality = 1
let lastFrameAt = 0
let frameSum = 0
let frameCount = 0
let disposed = false
let from = props.active
let to = props.active
let changedAt = -Infinity

/** 소프트웨어 렌더러(SwiftShader·llvmpipe 등)인지. GPU가 없는 CI·가상 머신에서 셰이더가 화면을 멈추게 하지 않으려고 봅니다. */
function isSoftwareRenderer(context: WebGLRenderingContext): boolean {
  const info = context.getExtension('WEBGL_debug_renderer_info')
  const renderer = String(context.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER) ?? '')
  return /swiftshader|llvmpipe|software|softpipe/i.test(renderer)
}

function setup(): boolean {
  // GPU 가속이 없으면 잡음 계산이 CPU에서 돌아 화면이 멈추므로 정적 대체 화면을 씁니다.
  gl =
    canvas.value?.getContext('webgl', {
      antialias: false,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: !props.allowSoftware,
    }) ?? null
  if (!gl) return false
  if (!props.allowSoftware && isSoftwareRenderer(gl)) {
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    gl = null
    return false
  }
  const found = createFullscreenShader(gl, VERTEX_SHADER, FRAGMENT_SHADER, UNIFORMS)
  if (!found) return false
  uniforms = found
  return true
}

function resize(): void {
  if (!canvas.value || !gl) return
  const scale = Math.min(window.devicePixelRatio || 1, 1) * quality
  const width = Math.max(1, Math.round(canvas.value.clientWidth * scale))
  const height = Math.max(1, Math.round(canvas.value.clientHeight * scale))
  if (canvas.value.width === width && canvas.value.height === height) return
  canvas.value.width = width
  canvas.value.height = height
  gl.viewport(0, 0, width, height)
  draw(performance.now())
}

/** 전환 진행도(0~1). 모션을 멈췄으면 바로 새 장면을 보여 줍니다. */
function progressAt(now: number): number {
  if (!enabled.value) return 1
  return Math.min(1, Math.max(0, (now - changedAt) / TRANSITION_MS))
}

function draw(now: number): void {
  if (!gl || !ready.value) return
  gl.uniform2f(uniforms.uResolution!, gl.drawingBufferWidth, gl.drawingBufferHeight)
  gl.uniform1f(uniforms.uTime!, enabled.value ? ((now - startedAt) / 1000) % TIME_WRAP_SECONDS : STILL_TIME)
  gl.uniform1f(uniforms.uFrom!, from)
  gl.uniform1f(uniforms.uTo!, to)
  gl.uniform1f(uniforms.uProgress!, progressAt(now))
  gl.drawArrays(gl.TRIANGLES, 0, 3)
}

function adaptQuality(now: number): void {
  if (lastFrameAt) {
    frameSum += now - lastFrameAt
    frameCount += 1
  }
  lastFrameAt = now
  // 한 장이 눈에 띄게 오래 걸리면 평균을 기다리지 않고 바로 해상도를 낮춥니다.
  if (frameCount > 0 && frameSum / frameCount > STALL_FRAME_MS && quality > MIN_QUALITY) {
    quality = MIN_QUALITY
    frameSum = 0
    frameCount = 0
    resize()
    return
  }
  if (frameCount < SAMPLE_FRAMES) return
  const average = frameSum / frameCount
  frameSum = 0
  frameCount = 0
  if (average > SLOW_FRAME_MS && quality > MIN_QUALITY) {
    quality = Math.max(MIN_QUALITY, quality * 0.8)
    resize()
  }
}

const loop = useVisibleFrameLoop(canvas, {
  onFrame: (now) => {
    draw(now)
    adaptQuality(now)
  },
  onStill: draw,
  onPlay: () => (lastFrameAt = 0),
  active: () => enabled.value && ready.value,
})

function drawOnce(): void {
  if (loop.isRunning() || pendingDraw) return
  pendingDraw = requestAnimationFrame((now) => {
    pendingDraw = 0
    draw(now)
  })
}

useResizeObserver(canvas, resize)

watch(
  () => props.active,
  (next) => {
    if (next === to) return
    const now = performance.now()
    // 전환 도중에 다시 바뀌면 지금 보이는 쪽에서 이어 갑니다.
    from = progressAt(now) < 0.5 ? from : to
    to = next
    changedAt = now
    drawOnce()
  },
)

useEventListener(canvas, 'webglcontextlost', (event: Event) => {
  if (disposed) return
  event.preventDefault()
  ready.value = false
})
useEventListener(canvas, 'webglcontextrestored', () => {
  if (disposed) return
  if (!setup()) {
    unsupported.value = true
    return
  }
  ready.value = true
  loop.play()
})

let idle = 0

function start(): void {
  if (disposed) return
  startedAt = performance.now()
  if (!setup()) {
    unsupported.value = true
    return
  }
  ready.value = true
  resize()
}

// 셰이더 컴파일이 첫 화면 글자를 늦추지 않도록, 글자가 그려진 뒤 한가할 때 켭니다.
onMounted(() => {
  idle = typeof requestIdleCallback === 'function' ? requestIdleCallback(start, { timeout: 600 }) : window.setTimeout(start, 60)
})

onBeforeUnmount(() => {
  disposed = true
  ready.value = false
  if (typeof cancelIdleCallback === 'function') cancelIdleCallback(idle)
  clearTimeout(idle)
  cancelAnimationFrame(pendingDraw)
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  gl = null
  uniforms = {}
})
</script>

<template>
  <div class="stage" aria-hidden="true">
    <canvas v-show="!unsupported" ref="canvas" class="stage__canvas" />
    <div v-if="unsupported" class="stage__fallback" :data-scene="active" />
  </div>
</template>

<style scoped>
.stage {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: #020a18;
}

.stage__canvas {
  display: block;
  width: 100%;
  height: 100%;
}

/* WebGL을 쓸 수 없을 때: 수면 위에 뜬 푸른 지구를 그라디언트로 대신합니다 */
.stage__fallback {
  width: 100%;
  height: 100%;
  background:
    radial-gradient(circle at 50% 38%, #3f8dff 0 9%, rgb(13 97 255 / 55%) 9.5%, transparent 15%),
    radial-gradient(ellipse 70% 22% at 50% 72%, rgb(13 97 255 / 35%), transparent 70%),
    linear-gradient(to bottom, #020a18 0%, #071c52 55%, #020a18 56%, #031033 100%);
}
</style>
