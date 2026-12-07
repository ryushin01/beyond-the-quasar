<script setup lang="ts">
// Histoire 스토리입니다. GroundTrackMap 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 위성 위치와 지상 궤적을 그리는 세계 지도(캔버스)입니다. 실제 스냅샷 대신 견본 위성(FIXTURES)을 넘겨, 언제 열어도 같은 내용이 보이게 합니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import { FIXTURES, ISS_FIXTURE } from '@/entities/satellite'

import GroundTrackMap from './GroundTrackMap.vue'
</script>

<template>
  <Story title="widgets/GroundTrackMap">
    <Variant title="평면"
      ><div style="display: flex; height: 480px"><GroundTrackMap :satellites="FIXTURES" :tracked="ISS_FIXTURE" /></div
    ></Variant>
  </Story>
</template>
