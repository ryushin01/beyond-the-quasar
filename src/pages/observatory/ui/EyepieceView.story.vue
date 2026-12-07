<script setup lang="ts">
// Histoire 스토리입니다. EyepieceView 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 망원경 접안렌즈로 본 일식·월식 그림입니다. 네 가지 상황을 고정된 시각으로 봅니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import { eyepieceScene } from '@/entities/sky'

import EyepieceView from './EyepieceView.vue'

// 관측지 두 곳
const ATACAMA = { latitude: -24.63, longitude: -70.4, elevationM: 2635 }
const DAEJEON = { latitude: 36.35, longitude: 127.38, elevationM: 70 }
// 그 시각·관측지에서 해와 달(또는 지구 그림자)이 어떻게 겹쳐 보이는지 계산한 장면
const solarPeak = eyepieceScene('solarEclipse', new Date('2027-02-06T16:03:00Z'), ATACAMA)
const solarPartial = eyepieceScene('solarEclipse', new Date('2027-02-06T15:10:00Z'), ATACAMA)
const lunar = eyepieceScene('lunarEclipse', new Date('2027-02-20T23:12:44Z'), DAEJEON)
const lunarTotal = eyepieceScene('lunarEclipse', new Date('2028-12-31T16:52:00Z'), DAEJEON)
</script>

<template>
  <Story title="pages/observatory/EyepieceView">
    <Variant title="금환일식 절정"
      ><div style="width: 360px; background: #000"><EyepieceView id="solarEclipse" :scene="solarPeak" /></div
    ></Variant>
    <Variant title="부분일식 진행"
      ><div style="width: 360px; background: #000"><EyepieceView id="solarEclipse" :scene="solarPartial" /></div
    ></Variant>
    <Variant title="반영월식"
      ><div style="width: 360px; background: #000"><EyepieceView id="lunarEclipse" :scene="lunar" /></div
    ></Variant>
    <Variant title="개기월식"
      ><div style="width: 360px; background: #000"><EyepieceView id="lunarEclipse" :scene="lunarTotal" /></div
    ></Variant>
  </Story>
</template>
