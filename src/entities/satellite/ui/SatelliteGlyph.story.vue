<script setup lang="ts">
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
