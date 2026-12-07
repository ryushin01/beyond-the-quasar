<script setup lang="ts">
// Histoire 스토리입니다. TelemetryPanel 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 추적 중인 위성의 원격 측정 패널입니다. 저궤도(ISS)와 군사 정지궤도(AEHF) 견본을 봅니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import { AEHF_FIXTURE, ISS_FIXTURE } from '@/entities/satellite'

import TelemetryPanel from './TelemetryPanel.vue'
</script>

<template>
  <Story title="widgets/TelemetryPanel">
    <Variant title="저궤도"><TelemetryPanel :satellite="ISS_FIXTURE" /></Variant>
    <Variant title="군사 정지궤도"><TelemetryPanel :satellite="AEHF_FIXTURE" /></Variant>
  </Story>
</template>
