<script setup lang="ts">
// Histoire 스토리입니다. SatelliteFilterPanel 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 위성 목록을 분류·임무로 거르는 패널입니다. 전체, 간단히, 카탈로그 타일 세 모양을 봅니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import type { Satellite } from '@/entities/satellite'

import SatelliteFilterPanel from './SatelliteFilterPanel.vue'

// 견본 위성이 함께 쓰는 값(필터가 보지 않는 필드는 비워 둠)
const base = {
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
  apogeeKm: null,
  perigeeKm: null,
  dualUse: false,
}
// 분류가 다른 위성 두 기 → 필터 단추에 개수가 1씩 나옵니다.
const satellites: Satellite[] = [
  { ...base, noradId: 1, name: 'AEHF-1', category: 'military', mission: 'milsatcom', orbit: 'GEO', owner: 'US' },
  { ...base, noradId: 2, name: 'ISS', category: 'crewed', mission: 'crewed', orbit: 'LEO', owner: 'ISS' },
]
</script>

<template>
  <Story title="features/SatelliteFilterPanel">
    <Variant title="전체"><SatelliteFilterPanel :satellites="satellites" /></Variant>
    <Variant title="간단히"><SatelliteFilterPanel :satellites="satellites" dense /></Variant>
    <Variant title="카탈로그 타일"
      ><div style="width: 19.5rem; padding: 1.25rem; background: #0b0c0e">
        <SatelliteFilterPanel :satellites="satellites" variant="tiles" /></div
    ></Variant>
  </Story>
</template>
