<script setup lang="ts">
// 임무 유형을 나타내는 작은 선 도식입니다(목록·필터용).
// 평소에는 멈춰 있고 spin이 켜지면 천천히 돕니다. 상세 대화상자의 큰 도식(SatelliteWireframe)과 같은 형상을 씁니다.
// onWatcherCleanup: watch가 다시 실행되기 직전이나 멈출 때 부를 정리 함수를 등록합니다(Vue 3.5).
import { computed, onWatcherCleanup, ref, watch } from 'vue'

import { useMotionPreference } from '@/shared/motion'

import { wireframeFormOf, wireframePath, wireframeSegments } from '../lib/wireframe'
import type { Mission } from '../model/types'

// Vue 3.5의 "반응형 props 구조 분해": 기본값을 = 로 바로 적을 수 있고, 꺼낸 변수도 반응성을 유지합니다.
// mission: 임무, spin: 돌릴지, tone: 색 계열
const { mission, spin = false, tone = 'signal' } = defineProps<{ mission: Mission; spin?: boolean; tone?: 'signal' | 'alert' }>()

const { enabled } = useMotionPreference()
// 위에서 살짝 내려다보는 각도(도)
const PITCH = 24
// 멈춰 있을 때의 좌우 각도(도)
const REST_YAW = 35
// 지금 좌우 각도. 바뀌면 path가 다시 계산되어 그림이 돕니다.
const yaw = ref(REST_YAW)
// 임무에 맞는 3D 선분 목록
const segments = computed(() => wireframeSegments(wireframeFormOf(mission)))
// 선분을 지금 각도로 돌려 만든 SVG 경로 글자
const path = computed(() => wireframePath(segments.value, yaw.value, PITCH))

// "돌려야 하는지"(spin이 켜졌고 모션이 허용됨)를 지켜봅니다.
watch(
  () => spin && enabled.value,
  (on) => {
    // 꺼졌으면 할 일이 없습니다. 돌던 루프는 아래에서 등록한 정리 함수가 이미 멈췄습니다.
    if (!on) return
    // 앞 프레임의 시각(0이면 첫 프레임)
    let last = 0
    // 예약한 프레임 번호
    let frame = requestAnimationFrame(function step(now: number) {
      // 흐른 시간에 비례해 돌립니다(1ms에 0.06°). 첫 프레임은 16ms(60fps 한 프레임)로 칩니다.
      yaw.value = (yaw.value + (last ? now - last : 16) * 0.06) % 360
      last = now
      frame = requestAnimationFrame(step)
    })
    // 조건이 바뀌어 watch가 다시 돌거나 컴포넌트가 사라질 때 루프를 멈춥니다.
    // 예전처럼 onBeforeUnmount와 stop 함수를 따로 둘 필요가 없습니다.
    onWatcherCleanup(() => cancelAnimationFrame(frame))
  },
)
</script>

<template>
  <svg class="glyph" :class="`glyph--${tone}`" viewBox="-165 -92 330 184" aria-hidden="true" focusable="false">
    <!-- 장식용 그림이라 화면 낭독기에서 숨기고(aria-hidden) 키보드 초점도 받지 않게 합니다(focusable). -->
    <path :d="path" />
  </svg>
</template>

<style scoped>
/* 선만 그립니다. 색은 부모의 글자색(currentcolor)을 따릅니다. */
.glyph {
  display: block;
  fill: none;
  stroke: currentcolor;
  stroke-width: 1.4;
  overflow: visible;
}

/* 그림이 커지거나 작아져도 선 굵기는 그대로 둡니다. */
.glyph path {
  vector-effect: non-scaling-stroke;
}
</style>
