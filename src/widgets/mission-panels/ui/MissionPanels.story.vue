<script setup lang="ts">
// Histoire 스토리입니다. MissionPanels 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 관제 화면의 탭 패널(통과 예측·상공·근접·일정·명령)입니다. 실제 스냅샷 대신 견본 위성(FIXTURES)을 넘겨, 언제 열어도 같은 내용이 보이게 합니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import { FIXTURES, ISS_FIXTURE } from '@/entities/satellite'

import MissionPanels from './MissionPanels.vue'
</script>

<template>
  <Story title="widgets/MissionPanels">
    <Variant title="기본"
      ><div style="display: flex; height: 460px"><MissionPanels :satellite="ISS_FIXTURE" :satellites="FIXTURES" /></div
    ></Variant>
  </Story>
</template>
