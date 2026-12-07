<script setup lang="ts">
// Histoire 스토리입니다. SatelliteWireframe 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 위성 상세에 나오는 선 도식(와이어프레임)입니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import { AEHF_FIXTURE, ISS_FIXTURE } from '../model/fixtures'
import SatelliteWireframe from './SatelliteWireframe.vue'
</script>

<template>
  <Story title="entities/SatelliteWireframe">
    <Variant title="군사"><SatelliteWireframe :satellite="AEHF_FIXTURE" /></Variant>
    <Variant title="유인"><SatelliteWireframe :satellite="ISS_FIXTURE" /></Variant>
  </Story>
</template>
