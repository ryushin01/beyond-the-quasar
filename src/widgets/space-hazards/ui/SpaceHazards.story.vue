<script setup lang="ts">
// Histoire 스토리입니다. SpaceHazards 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 우주 기상과 소행성 접근 패널입니다. NOAA에 닿으면 실시간, 아니면 스냅샷으로 보입니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import SpaceHazards from './SpaceHazards.vue'
</script>

<template>
  <Story title="widgets/SpaceHazards">
    <Variant title="실시간(NOAA·스냅샷)"><SpaceHazards /></Variant>
  </Story>
</template>
