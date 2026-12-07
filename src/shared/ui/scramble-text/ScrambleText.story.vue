<script setup lang="ts">
// Histoire 스토리입니다. ScrambleText 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 포인터를 올리면 글자가 뒤섞였다 돌아오는 글자입니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import ScrambleText from './ScrambleText.vue'
</script>

<template>
  <Story title="shared/ScrambleText">
    <Variant title="링크 안에서">
      <a href="#" style="font-family: monospace"><ScrambleText text="SATELLITE CONTROL" /></a>
    </Variant>
  </Story>
</template>
