<script setup lang="ts">
// Histoire 스토리입니다. QuasarField 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 홈의 WebGL 별밭 배경입니다. progress는 스크롤 진행도(0~1)에 따른 장면 변화입니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import QuasarField from './QuasarField.vue'
</script>

<template>
  <Story title="widgets/QuasarField">
    <Variant title="기본"
      ><div style="position: relative; height: 480px"><QuasarField /></div
    ></Variant>
    <Variant title="진행 0.6"
      ><div style="position: relative; height: 480px"><QuasarField :progress="0.6" /></div
    ></Variant>
  </Story>
</template>
