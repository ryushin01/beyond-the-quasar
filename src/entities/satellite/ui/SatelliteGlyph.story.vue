<script setup lang="ts">
// Histoire 스토리입니다. SatelliteGlyph 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 임무마다 다른 위성 도식(SVG)을 한눈에 비교하고, 도는 모습도 봅니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import { MISSIONS } from '../model/types'
import SatelliteGlyph from './SatelliteGlyph.vue'
</script>

<template>
  <Story title="entities/satellite/SatelliteGlyph">
    <Variant title="임무별">
      <div style="display: grid; grid-template-columns: repeat(4, 8rem); gap: 1px; background: #22262c; color: #2f7bff">
        <div v-for="mission in MISSIONS" :key="mission" style="padding: 1rem; background: #15181d">
          <SatelliteGlyph :mission="mission" />
          <small style="color: #a7b2bf">{{ mission }}</small>
        </div>
      </div>
    </Variant>
    <Variant title="도는 도식">
      <div style="width: 16rem; color: #00a1ff"><SatelliteGlyph mission="weather" spin /></div>
    </Variant>
  </Story>
</template>
