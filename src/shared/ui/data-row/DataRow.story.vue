<script setup lang="ts">
// Histoire 스토리입니다. DataRow 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 이름과 값을 한 줄로 보여 주는 부품입니다. 값이 없을 때의 모양도 봅니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import DataRow from './DataRow.vue'
</script>

<template>
  <Story title="shared/DataRow">
    <Variant title="기본">
      <dl><DataRow label="ALTITUDE" value="418.2 km" /><DataRow label="EMPTY" /></dl>
    </Variant>
  </Story>
</template>
