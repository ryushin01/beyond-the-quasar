<script setup lang="ts">
// Histoire 스토리입니다. RouteShutter 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 화면을 옮길 때 덮었다 걷히는 격자 막입니다. 단추를 눌러 연출을 재생해 봅니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import { ref } from 'vue'

import RouteShutter from './RouteShutter.vue'

// 컴포넌트가 defineExpose로 내놓은 함수(cover, reveal)를 부르려고 컴포넌트를 ref로 잡습니다.
const shutter = ref<InstanceType<typeof RouteShutter>>()
// 덮기가 끝난 뒤 걷습니다(앱에서는 그 사이에 화면이 바뀜).
async function play(): Promise<void> {
  await shutter.value?.cover()
  await shutter.value?.reveal()
}
</script>

<template>
  <Story title="widgets/RouteShutter">
    <Variant title="재생">
      <button type="button" @click="play">재생</button>
      <RouteShutter ref="shutter" />
    </Variant>
  </Story>
</template>
