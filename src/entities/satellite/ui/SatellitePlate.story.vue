<script setup lang="ts">
// Histoire 스토리입니다. SatellitePlate 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 위성 한 기를 보여 주는 카드(플레이트)입니다. 군사·유인 두 분류의 모양 차이를 봅니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import type { Satellite } from '../model/types'
import SatellitePlate from './SatellitePlate.vue'

// 두 견본이 함께 쓰는 값. 궤도 요소(line1·line2)는 플레이트가 쓰지 않아 비워 둡니다.
const base = {
  line1: '',
  line2: '',
  launchSite: 'AFETR',
  launchDate: '2010-08-14',
  opsStatus: '+',
  periodMin: 1436,
  inclinationDeg: 3,
  rcsM2: null,
  epoch: new Date(),
  objectId: '2010-039A',
}
// satisfies Satellite: 타입에 맞는지 검사하되, 값의 구체적인 타입(예: 'military')은 그대로 둡니다.
const military = {
  ...base,
  noradId: 36868,
  name: 'AEHF-1 (USA 214)',
  category: 'military',
  mission: 'milsatcom',
  orbit: 'GEO',
  owner: 'US',
  dualUse: false,
  apogeeKm: 35800,
  perigeeKm: 35780,
} satisfies Satellite
const crewed = {
  ...base,
  noradId: 25544,
  name: 'ISS (ZARYA)',
  category: 'crewed',
  mission: 'crewed',
  orbit: 'LEO',
  owner: 'ISS',
  dualUse: false,
  apogeeKm: 420,
  perigeeKm: 410,
} satisfies Satellite
</script>

<template>
  <Story title="entities/SatellitePlate">
    <Variant title="군사"
      ><div style="width: 280px"><SatellitePlate :satellite="military" /></div
    ></Variant>
    <Variant title="유인"
      ><div style="width: 280px"><SatellitePlate :satellite="crewed" /></div
    ></Variant>
  </Story>
</template>
