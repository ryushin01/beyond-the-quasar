<script setup lang="ts">
// Histoire 스토리입니다. TargetList 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 관측 대상 목록입니다. 날짜와 고른 대상을 고정해 둡니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import TargetList from './TargetList.vue'

// 대전의 밤 22시(UTC 13시)
const date = new Date('2026-11-06T13:00:00Z')
</script>

<template>
  <Story title="widgets/TargetList">
    <Variant title="기본"><TargetList :date="date" selected-id="3c273" /></Variant>
  </Story>
</template>
