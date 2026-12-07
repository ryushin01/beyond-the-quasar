<script setup lang="ts">
// Histoire 스토리입니다. StaleSnapshotNotice 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 궤도 스냅샷이 오래됐을 때 띄우는 안내입니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import StaleSnapshotNotice from './StaleSnapshotNotice.vue'
</script>

<template>
  <Story title="entities/StaleSnapshotNotice">
    <Variant title="14일 지남"><StaleSnapshotNotice :days="14" /></Variant>
  </Story>
</template>
