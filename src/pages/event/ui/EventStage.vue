<script setup lang="ts">
// 이벤트 화면의 배경 장면입니다. WebGL 셰이더로 "입구(빛의 고리)"와 "사건의 지평선(블랙홀)" 두 장면을 섞어 그립니다.
// 문맥 준비·크기 맞추기·해상도 낮추기·정리 같은 공통 일은 useShaderStage가 맡습니다.
import { useTemplateRef, watch } from 'vue'

import { useShaderStage } from '@/shared/motion'

import { FRAGMENT_SHADER, VERTEX_SHADER } from '../lib/shader'

// mix: 두 장면의 비율(0 입구 ~ 1 지평선), fall: 블랙홀로 떨어지는 정도, dim: 글을 읽는 구역의 어둡기
// allowSoftware: GPU 없는 소프트웨어 렌더러도 허용할지(테스트용)
const {
  mix = 0,
  fall = 0,
  dim = 0,
  allowSoftware = false,
} = defineProps<{ mix?: number; fall?: number; dim?: number; allowSoftware?: boolean }>()

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')

const { unsupported, drawOnce } = useShaderStage(canvas, {
  vertex: VERTEX_SHADER,
  fragment: FRAGMENT_SHADER,
  uniforms: ['uResolution', 'uTime', 'uMix', 'uFall', 'uDim'],
  // 매 프레임: 스크롤 위치로 정해진 세 값을 셰이더에 넘깁니다.
  write: (gl, uniforms) => {
    gl.uniform1f(uniforms.uMix, mix)
    gl.uniform1f(uniforms.uFall, fall)
    gl.uniform1f(uniforms.uDim, dim)
  },
  // 모션을 멈췄을 때 고정해 두는 장면 시간
  stillTime: 21,
  // GPU 가속이 없으면 광선 적분이 CPU에서 돌아 화면이 멈추므로, 그런 환경에서는 문맥을 받지 않고 정적인 대신 그림을 씁니다.
  allowSoftware: () => allowSoftware,
})

// 모션이 꺼져 루프가 돌지 않을 때도, 스크롤로 장면 값이 바뀌면 한 장만 다시 그립니다.
watch(() => [mix, fall, dim], drawOnce)
</script>

<template>
  <div class="stage" aria-hidden="true">
    <!-- 장식용 배경이라 낭독기에서 숨깁니다. WebGL을 못 쓰면 아래 CSS 그림이 대신합니다. -->
    <canvas v-show="!unsupported" ref="canvas" class="stage__canvas" />
    <div v-if="unsupported" class="stage__fallback" />
  </div>
</template>

<style scoped>
/* 배경: 부모를 가득 채웁니다. */
.stage {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: #00030c;
}

/* 캔버스는 배경을 가득 채웁니다. */
.stage__canvas {
  display: block;
  width: 100%;
  height: 100%;
}

/* WebGL을 쓸 수 없을 때의 대신 그림: 빛의 고리와 그 아래 수면의 빛 */
.stage__fallback {
  width: 100%;
  height: 100%;
  background:
    radial-gradient(circle at 50% 42%, transparent 0 14%, rgb(26 63 224 / 90%) 15%, transparent 19%),
    radial-gradient(ellipse 80% 30% at 50% 70%, rgb(20 48 170 / 50%), transparent 70%), #00030c;
}
</style>
