<script setup lang="ts">
// Histoire 스토리입니다. EventStage 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 이벤트 화면의 WebGL 배경(블랙홀)입니다. mix는 입구 → 블랙홀 전환 정도, fall은 빨려 들어가는 정도입니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import EventStage from './EventStage.vue'
</script>

<template>
  <Story title="pages/event/EventStage">
    <Variant title="입구"
      ><div style="position: relative; height: 480px"><EventStage /></div
    ></Variant>
    <Variant title="블랙홀"
      ><div style="position: relative; height: 480px"><EventStage :mix="1" /></div
    ></Variant>
    <Variant title="낙하"
      ><div style="position: relative; height: 480px"><EventStage :mix="1" :fall="0.5" /></div
    ></Variant>
  </Story>
</template>
