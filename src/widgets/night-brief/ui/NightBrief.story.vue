<script setup lang="ts">
// Histoire 스토리입니다. NightBrief 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 오늘 밤 브리핑(해·달이 뜨고 지는 시각, 달 위상)입니다. 보통 날과 보름달을 봅니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import NightBrief from './NightBrief.vue'

// 날짜를 고정합니다. 두 번째는 보름달인 날입니다.
const date = new Date('2026-11-06T00:00:00Z')
const full = new Date('2026-08-28T04:00:00Z')
</script>

<template>
  <Story title="widgets/NightBrief">
    <Variant title="기본"><NightBrief :date="date" /></Variant>
    <Variant title="보름달"><NightBrief :date="full" /></Variant>
  </Story>
</template>
