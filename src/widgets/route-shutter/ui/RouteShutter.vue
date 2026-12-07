<script setup lang="ts">
// 화면을 바꿀 때 쓰는 셔터입니다. 세로 기둥 여덟 개가 아래에서 올라와 화면을 덮었다가(cover), 위로 빠지며 새 화면을 드러냅니다(reveal).
// 부모(App.vue)가 ref로 이 컴포넌트를 잡아 두 함수를 부릅니다.
import { useTemplateRef } from 'vue'

import { EASE, gsap, useMotionPreference } from '@/shared/motion'

// 기둥 수(CSS의 grid-template-columns와 맞춰야 함)
const COLUMNS = 8
const { enabled } = useMotionPreference()
const root = useTemplateRef<HTMLElement>('root')

// 기둥 요소들
function columns(): Element[] {
  return root.value ? [...root.value.children] : []
}

// 덮기: 기둥이 아래에서 위로 자라 화면을 가립니다. 다 덮이면 끝나는 Promise를 돌려줘, 부른 쪽이 await로 기다릴 수 있습니다.
// 모션이 꺼져 있으면 바로 끝난 Promise를 돌려줍니다.
function cover(): Promise<void> {
  if (!enabled.value) return Promise.resolve()
  return new Promise((resolve) => {
    // 아래를 기준점으로 높이 0에서 시작
    gsap.set(columns(), { transformOrigin: 'bottom', scaleY: 0 })
    // 기둥마다 0.03초씩 늦게 자랍니다. 마지막 기둥까지 끝나면 resolve
    gsap.to(columns(), { scaleY: 1, duration: 0.5, ease: EASE.inOut, stagger: 0.03, onComplete: resolve })
  })
}

// 드러내기: 기준점을 위로 바꿔, 기둥이 위쪽으로 줄어들며 사라집니다.
function reveal(): Promise<void> {
  if (!enabled.value) return Promise.resolve()
  return new Promise((resolve) => {
    gsap.set(columns(), { transformOrigin: 'top' })
    gsap.to(columns(), { scaleY: 0, duration: 0.55, ease: EASE.inOut, stagger: 0.03, onComplete: resolve })
  })
}

// 부모가 쓸 수 있게 두 함수를 내놓습니다.
defineExpose({ cover, reveal })
</script>

<template>
  <div ref="root" class="shutter" aria-hidden="true">
    <span v-for="index in COLUMNS" :key="index" class="shutter__col" />
  </div>
</template>

<style scoped>
/* 화면 전체를 덮는 여덟 칸 격자. 평소에는 기둥 높이가 0이라 보이지 않고, 마우스 조작도 통과시킵니다. */
.shutter {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  pointer-events: none;
}

/* 기둥 하나: 신호색. margin-right: -1px로 기둥 사이 틈을 메웁니다. */
.shutter__col {
  display: block;
  margin-right: -1px;
  background: var(--signal);
  transform: scaleY(0);
}

/* 짝수 번째 기둥은 글자색(줄무늬) */
.shutter__col:nth-child(even) {
  background: var(--ink);
}
</style>
