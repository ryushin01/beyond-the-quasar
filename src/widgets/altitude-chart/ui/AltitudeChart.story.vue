<script setup lang="ts">
// Histoire 스토리입니다. AltitudeChart 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 관측 대상이 밤사이 얼마나 높이 뜨는지 그리는 고도 곡선입니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import { TARGETS } from '@/entities/sky'

import AltitudeChart from './AltitudeChart.vue'

// 곡선이 시작하는 시각을 고정해, 언제 열어도 같은 그림이 나오게 합니다.
const from = new Date('2026-11-06T09:00:00Z')
</script>

<template>
  <Story title="widgets/AltitudeChart">
    <Variant title="플레이아데스"><AltitudeChart :target="TARGETS[10]!" :from="from" /></Variant>
  </Story>
</template>
