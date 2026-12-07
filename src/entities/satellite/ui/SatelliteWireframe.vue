<script setup lang="ts">
// 위성 상세 대화상자에 보이는 큰 선 도식입니다. 모션이 허용되면 천천히 돕니다.
import { computed, onWatcherCleanup, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { gsap, useMotionPreference } from '@/shared/motion'

import { wireframeFormOf, wireframePath, wireframeSegments } from '../lib/wireframe'
import type { Satellite } from '../model/types'

const { satellite } = defineProps<{ satellite: Satellite }>()

const { t } = useI18n()
const { enabled } = useMotionPreference()

// 위에서 살짝 내려다보는 각도(도)
const PITCH = 24
// 멈춰 있을 때의 좌우 각도(도)
const REST_YAW = 35
// 지금 좌우 각도
const yaw = ref(REST_YAW)
// 임무에 맞는 3D 선분 목록
const segments = computed(() => wireframeSegments(wireframeFormOf(satellite.mission)))
// 지금 각도로 돌린 SVG 경로
const path = computed(() => wireframePath(segments.value, yaw.value, PITCH))

// GSAP 시계가 매 프레임 부르는 함수. 두 번째 인자가 "앞 프레임 이후 흐른 밀리초"입니다.
function spin(_time: number, deltaMs: number): void {
  yaw.value = (yaw.value + deltaMs * 0.012) % 360
}

// 모션 허용 상태에 맞춰 회전을 켜고 끕니다(immediate: 지금 상태로 바로 한 번 실행).
watch(
  enabled,
  (on) => {
    // 모션이 꺼지면 기본 각도로 되돌려 멈춘 그림을 보여 줍니다.
    if (!on) {
      yaw.value = REST_YAW
      return
    }
    // GSAP의 프레임 시계에 태웁니다(직접 requestAnimationFrame을 돌리지 않아도 됨).
    gsap.ticker.add(spin)
    // 상태가 바뀌거나 컴포넌트가 사라질 때 시계에서 내립니다.
    onWatcherCleanup(() => gsap.ticker.remove(spin))
  },
  { immediate: true },
)
</script>

<template>
  <figure class="wire" :class="{ 'wire--military': satellite.category === 'military' }">
    <!-- 그림 자체는 장식이고, 아래 figcaption이 "도식"임을 글로 알려 줍니다. -->
    <svg class="wire__art" viewBox="-165 -92 330 184" aria-hidden="true" focusable="false">
      <path :d="path" />
    </svg>
    <figcaption class="wire__caption">{{ t('catalog.schematic') }}</figcaption>
  </figure>
</template>

<style scoped>
/* 모눈종이 바탕: 가로줄·세로줄 그라디언트 두 장을 1.5rem 간격으로 반복합니다. */
.wire {
  position: relative;
  margin: 0;
  background-image: linear-gradient(var(--line) 1px, transparent 1px), linear-gradient(90deg, var(--line) 1px, transparent 1px);
  background-size: 1.5rem 1.5rem;
  border: 1px solid var(--line);
}

/* 도식: 화면 높이에 따라 6~10rem 사이로 */
.wire__art {
  display: block;
  width: 100%;
  height: clamp(6rem, 18vh, 10rem);
  fill: none;
  stroke: var(--signal-text);
  stroke-width: 1;
}

/* 크기가 바뀌어도 선 굵기는 그대로 */
.wire__art path {
  vector-effect: non-scaling-stroke;
}

/* 군사 위성은 경고색 선 */
.wire--military .wire__art {
  stroke: var(--alert);
}

/* 그림 설명 줄 */
.wire__caption {
  padding: 0.25rem 0.5rem;
  background: var(--raised);
  border-top: 1px solid var(--line);
  color: var(--muted);
  font: 500 0.6875rem var(--font-mono);
}
</style>
