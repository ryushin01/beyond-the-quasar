<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'

import { useMotionPreference } from '@/shared/motion'

import { wireframeFormOf, wireframePath, wireframeSegments } from '../lib/wireframe'
import type { Mission } from '../model/types'

/**
 * 임무 유형을 나타내는 작은 선 도식(목록·필터용). 평소에는 멈춰 있고, `spin`이 켜지면 천천히 돕니다.
 * 상세 대화상자의 큰 도식(SatelliteWireframe)과 같은 형상을 씁니다.
 */
const props = withDefaults(defineProps<{ mission: Mission; spin?: boolean; tone?: 'signal' | 'alert' }>(), { spin: false, tone: 'signal' })

const { enabled } = useMotionPreference()
const PITCH = 24
const REST_YAW = 35
const yaw = ref(REST_YAW)
const segments = computed(() => wireframeSegments(wireframeFormOf(props.mission)))
const path = computed(() => wireframePath(segments.value, yaw.value, PITCH))

let frame = 0
let last = 0

function step(now: number): void {
  yaw.value = (yaw.value + (last ? now - last : 16) * 0.06) % 360
  last = now
  frame = requestAnimationFrame(step)
}

function stop(): void {
  cancelAnimationFrame(frame)
  frame = 0
  last = 0
}

watch(
  () => props.spin && enabled.value,
  (on) => {
    stop()
    if (on) frame = requestAnimationFrame(step)
  },
)
onBeforeUnmount(stop)
</script>

<template>
  <svg class="glyph" :class="`glyph--${tone}`" viewBox="-165 -92 330 184" aria-hidden="true" focusable="false">
    <path :d="path" />
  </svg>
</template>

<style scoped>
.glyph {
  display: block;
  fill: none;
  stroke: currentcolor;
  stroke-width: 1.4;
  overflow: visible;
}

.glyph path {
  vector-effect: non-scaling-stroke;
}
</style>
