<script setup lang="ts">
// Histoire 스토리입니다. PanelFrame 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 제목과 코드가 붙은 패널 틀입니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import PanelFrame from './PanelFrame.vue'
</script>

<template>
  <Story title="shared/PanelFrame">
    <Variant title="코드 표시">
      <PanelFrame title="원격 측정" code="TLM-01"><p style="padding: 1rem">내용</p></PanelFrame>
    </Variant>
  </Story>
</template>
