<script setup lang="ts">
// Histoire 스토리입니다. CommandPalette 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 위성과 화면을 찾는 검색 팔레트입니다(Ctrl+K).
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import CommandPalette from './CommandPalette.vue'
</script>

<template>
  <Story title="features/CommandPalette">
    <Variant title="기본"><CommandPalette /></Variant>
  </Story>
</template>
