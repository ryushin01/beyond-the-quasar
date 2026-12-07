<script setup lang="ts">
// Histoire 스토리입니다. SatelliteTags 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 위성의 분류·임무·겸용 꼬리표입니다. 전체와 간단히(compact) 두 가지를 봅니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import type { Satellite } from '../model/types'
import SatelliteTags from './SatelliteTags.vue'

// 군·민 겸용(dualUse) 꼬리표까지 모두 나오는 견본
const satellite: Satellite = {
  line1: '',
  line2: '',
  launchSite: null,
  launchDate: null,
  opsStatus: '+',
  periodMin: null,
  inclinationDeg: null,
  rcsM2: null,
  epoch: new Date(),
  objectId: null,
  noradId: 31598,
  name: 'COSMO-SKYMED 1',
  category: 'military',
  mission: 'isr',
  orbit: 'LEO',
  owner: 'IT',
  dualUse: true,
  apogeeKm: null,
  perigeeKm: null,
}
</script>

<template>
  <Story title="entities/SatelliteTags">
    <Variant title="전체"><SatelliteTags :satellite="satellite" /></Variant>
    <Variant title="간단히"><SatelliteTags :satellite="satellite" compact /></Variant>
  </Story>
</template>
