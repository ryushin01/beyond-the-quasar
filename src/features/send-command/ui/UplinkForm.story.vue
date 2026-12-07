<script setup lang="ts">
// Histoire 스토리입니다. UplinkForm 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 위성에 (모의) 명령을 보내는 양식입니다. 교신 가능(거리 있음)과 불가(거리 없음)를 봅니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import UplinkForm from './UplinkForm.vue'
</script>

<template>
  <Story title="features/UplinkForm">
    <Variant title="교신 가능"><UplinkForm :norad-id="25544" satellite-name="ISS (ZARYA)" :range-km="812" /></Variant>
    <Variant title="교신 불가"><UplinkForm :norad-id="36868" satellite-name="AEHF-1" :range-km="null" /></Variant>
  </Story>
</template>
