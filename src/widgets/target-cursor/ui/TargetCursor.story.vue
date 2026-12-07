<script setup lang="ts">
// Histoire 스토리입니다. TargetCursor 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 마우스를 따라다니는 조준 커서입니다. 단추 위에 올리면 모양이 바뀝니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import TargetCursor from './TargetCursor.vue'
</script>

<template>
  <Story title="widgets/TargetCursor">
    <Variant title="마우스를 움직여 보세요"><button type="button">대상</button><TargetCursor /></Variant>
  </Story>
</template>
