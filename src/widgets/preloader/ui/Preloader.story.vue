<script setup lang="ts">
// Histoire 스토리입니다. Preloader 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 첫 방문에 뜨는 프리로더입니다. 탭(세션)마다 한 번만 재생됩니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import Preloader from './Preloader.vue'
</script>

<template>
  <Story title="widgets/Preloader">
    <Variant title="세션당 한 번 재생"><Preloader /></Variant>
  </Story>
</template>
