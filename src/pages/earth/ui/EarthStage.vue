<script setup lang="ts">
// 「우주에서 지구를 보다」의 배경 장면입니다. WebGL 셰이더로 여섯 장면을 그리고, 장이 바뀌면 블록 단위로 전환합니다.
// 문맥 준비·크기 맞추기·해상도 낮추기·정리 같은 공통 일은 useShaderStage가 맡고, 여기서는 "장면 전환"만 다룹니다.
import { useTemplateRef, watch } from 'vue'

import { useMotionPreference, useShaderStage } from '@/shared/motion'

import { FRAGMENT_SHADER, VERTEX_SHADER } from '../lib/shader'

// active: 보여 줄 장면 번호, allowSoftware: GPU 없는 소프트웨어 렌더러도 허용할지(테스트용)
const { active = 0, allowSoftware = false } = defineProps<{ active?: number; allowSoftware?: boolean }>()

// 장면이 블록 단위로 바뀌는 데 걸리는 시간(ms)
const TRANSITION_MS = 1400

const { enabled } = useMotionPreference()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')

// 전환 상태: from 장면에서 to 장면으로, changedAt에 시작. 그리기에만 쓰는 값이라 반응형이 아닙니다.
let from = active
let to = active
let changedAt = -Infinity

// 전환 진행률(0~1). 모션을 멈췄으면 바로 새 장면(1)을 보여 줍니다.
function progressAt(now: number): number {
  if (!enabled.value) return 1
  return Math.min(1, Math.max(0, (now - changedAt) / TRANSITION_MS))
}

const { unsupported, drawOnce } = useShaderStage(canvas, {
  vertex: VERTEX_SHADER,
  fragment: FRAGMENT_SHADER,
  uniforms: ['uResolution', 'uTime', 'uFrom', 'uTo', 'uProgress'],
  // 매 프레임: 전환 전·후 장면 번호와 진행률을 셰이더에 넘깁니다.
  write: (gl, uniforms, now) => {
    gl.uniform1f(uniforms.uFrom, from)
    gl.uniform1f(uniforms.uTo, to)
    gl.uniform1f(uniforms.uProgress, progressAt(now))
  },
  // 모션이 꺼져 있을 때의 장면 시간(보기 좋은 정지 화면이 나오는 값)
  stillTime: 12,
  allowSoftware: () => allowSoftware,
  // GPU 가속이 없으면 잡음 계산이 CPU에서 돌아 화면이 멈추므로 정적인 대신 그림을 씁니다.
  rejectSoftwareRenderer: true,
  // 평균 프레임 시간이 120ms를 넘게 버벅이면 바로 가장 낮은 해상도로 내립니다.
  stallFrameMs: 120,
})

// 장이 바뀌면 전환을 시작합니다.
watch(
  () => active,
  (next) => {
    if (next === to) return
    const now = performance.now()
    // 전환 도중에 또 바뀌면, 지금 더 많이 보이는 쪽 장면에서 이어 갑니다(절반을 넘겼으면 새 장면).
    from = progressAt(now) < 0.5 ? from : to
    to = next
    changedAt = now
    drawOnce()
  },
)
</script>

<template>
  <div class="stage" aria-hidden="true">
    <!-- 장식용 배경이라 낭독기에서 숨깁니다. WebGL을 못 쓰면 아래 CSS 그림이 대신합니다. -->
    <canvas v-show="!unsupported" ref="canvas" class="stage__canvas" />
    <div v-if="unsupported" class="stage__fallback" :data-scene="active" />
  </div>
</template>

<style scoped>
/* 배경: 부모를 가득 채웁니다. */
.stage {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: #020a18;
}

/* 캔버스는 배경을 가득 채웁니다(실제 픽셀 수가 적어도 CSS가 늘려 줌). */
.stage__canvas {
  display: block;
  width: 100%;
  height: 100%;
}

/* WebGL을 쓸 수 없을 때의 대신 그림: 수면 위에 뜬 푸른 지구를 그라디언트 세 장으로 그립니다(지구 → 수면의 빛 → 하늘과 물). */
.stage__fallback {
  width: 100%;
  height: 100%;
  background:
    radial-gradient(circle at 50% 38%, #3f8dff 0 9%, rgb(13 97 255 / 55%) 9.5%, transparent 15%),
    radial-gradient(ellipse 70% 22% at 50% 72%, rgb(13 97 255 / 35%), transparent 70%),
    linear-gradient(to bottom, #020a18 0%, #071c52 55%, #020a18 56%, #031033 100%);
}
</style>
