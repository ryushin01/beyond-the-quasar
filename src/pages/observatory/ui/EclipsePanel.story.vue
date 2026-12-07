<script setup lang="ts">
// Histoire 스토리입니다. EclipsePanel 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 일식·월식의 진행을 시각 막대로 돌려 보는 패널입니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import { ref } from 'vue'

import { eclipseWindow } from '@/entities/sky'

import EclipsePanel from './EclipsePanel.vue'

// 관측지(대전)와, 그곳에서 본 2027년 2월 반영월식의 시작·절정·끝
const DAEJEON = { latitude: 36.35, longitude: 127.38, elevationM: 70 }
const lunar = eclipseWindow('lunarEclipse', new Date('2027-02-20T23:12:44Z'), DAEJEON)!
// 절정에서 몇 분 떨어진 시각을 볼지(시각 막대가 바꾸는 값, v-model:offset)
const offset = ref(0)
</script>

<template>
  <Story title="pages/observatory/EclipsePanel">
    <Variant title="반영월식(대전)"
      ><EclipsePanel v-model:offset="offset" :eclipse="lunar" :date="new Date(lunar.peak.getTime() + offset * 60_000)"
    /></Variant>
  </Story>
</template>
