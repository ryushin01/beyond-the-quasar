<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { formatNumber } from '@/shared/lib'

import type { Satellite } from '../model/types'
import SatelliteGlyph from './SatelliteGlyph.vue'
import SatelliteTags from './SatelliteTags.vue'

const props = defineProps<{ satellite: Satellite }>()
defineEmits<{ open: [] }>()

const { t } = useI18n()
/** 마우스를 올리면 도식이 돌고 큰 임무 코드가 밝아집니다(참고 사이트의 위성 목록과 같은 반응). */
const hovered = ref(false)

const altitude = computed(() => {
  const { apogeeKm, perigeeKm } = props.satellite
  return apogeeKm !== null && perigeeKm !== null ? (apogeeKm + perigeeKm) / 2 : null
})
const military = computed(() => props.satellite.category === 'military')
</script>

<template>
  <article class="plate" :class="{ 'plate--military': military }" @pointerenter="hovered = true" @pointerleave="hovered = false">
    <p class="plate__top">
      <span class="plate__code">{{ t(`categoryCodes.${satellite.category}`) }}</span>
      <span class="plate__meta">
        <span class="plate__id">#{{ satellite.noradId }}</span>
        <span class="plate__actions"><slot name="actions" /></span>
      </span>
    </p>
    <SatelliteGlyph class="plate__glyph" :mission="satellite.mission" :spin="hovered" :tone="military ? 'alert' : 'signal'" />
    <div class="plate__bottom">
      <p class="plate__mission" aria-hidden="true">{{ t(`missionCodes.${satellite.mission}`) }}</p>
      <h3 class="plate__name">
        <button type="button" class="plate__button" :aria-label="t('catalog.open', { name: satellite.name })" @click="$emit('open')">
          {{ satellite.name }}
        </button>
      </h3>
      <p class="plate__desc">
        {{ t(`missions.${satellite.mission}`) }} · <span class="plate__alt">{{ formatNumber(altitude) }} km</span>
      </p>
      <SatelliteTags :satellite="satellite" />
    </div>
  </article>
</template>

<style scoped>
/* 어두운 칸 위에 파란 선 도식과 큰 회색 이름을 두는 타일(EnduroSat 'Select your application'·위성 목록) */
.plate {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.75rem;
  min-height: 22rem;
  height: 100%;
  padding: 1rem 1.125rem 1.25rem;
  overflow: hidden;
  background: var(--tile, #0e1013);
  color: #fff;
  container-type: inline-size;
  transition: background-color 0.4s ease;
}

/* 위쪽 선이 왼쪽에서 차오릅니다 */
.plate::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  height: 2px;
  background: var(--tile-accent, #00a1ff);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.6s cubic-bezier(0.65, 0, 0.35, 1);
}

.plate:hover,
.plate:focus-within {
  background: var(--tile-hover, #15181d);
}

.plate:hover::before,
.plate:focus-within::before {
  transform: scaleX(1);
}

.plate:has(.plate__button:focus-visible) {
  outline: 2px solid var(--tile-accent, #00a1ff);
  outline-offset: -2px;
}

.plate--military {
  --tile-accent: #fc6a18;
}

.plate__top {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 0;
  color: #68717d;
  font: 600 0.75rem/1 var(--catalog-sans, var(--font-sans));
  letter-spacing: -0.02em;
  text-transform: uppercase;
}

.plate--military .plate__code {
  color: #fc6a18;
}

.plate__meta {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

/* 카드 전체를 덮는 버튼보다 위에 둡니다 */
.plate__actions {
  position: relative;
  z-index: 2;
  display: inline-flex;
  margin: -0.5rem -0.5rem -0.5rem 0;
}

.plate__glyph {
  align-self: center;
  width: 78%;
  height: auto;
  margin: 0.5rem 0;
  color: #2f7bff;
  filter: drop-shadow(0 0 6px rgb(0 161 255 / 35%));
  transition:
    color 0.4s ease,
    transform 0.8s cubic-bezier(0.16, 1, 0.3, 1);
}

.plate--military .plate__glyph {
  color: #fc6a18;
  filter: drop-shadow(0 0 6px rgb(252 106 24 / 30%));
}

.plate:hover .plate__glyph {
  color: #00a1ff;
  transform: scale(1.06);
}

.plate--military:hover .plate__glyph {
  color: #ff8a45;
}

.plate__bottom {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

/* 참고 사이트 위성 목록의 'FRAME S'처럼 큰 회색 이름 */
.plate__mission {
  margin: 0;
  color: #a7b2bf;
  font: 600 clamp(2rem, 19cqi, 3.5rem) / 0.9 var(--catalog-sans, var(--font-display));
  letter-spacing: -0.03em;
  text-transform: uppercase;
  white-space: nowrap;
  transition: color 0.35s ease;
}

.plate:hover .plate__mission {
  color: #fff;
}

.plate__name {
  margin: 0;
  color: #a7b2bf;
  font: 500 1.125rem/1.2 var(--catalog-sans, var(--font-sans));
  letter-spacing: -0.03em;
  transition: color 0.35s ease;
}

.plate:hover .plate__name {
  color: #fff;
}

.plate__button {
  all: unset;
  cursor: pointer;
}

/* 카드 전체를 누를 수 있게 합니다 */
.plate__button::after {
  content: '';
  position: absolute;
  inset: -100vh;
}

.plate__desc {
  margin: 0 0 0.25rem;
  color: #68717d;
  font: 500 0.8125rem/1.35 var(--catalog-sans, var(--font-sans));
}

.plate__alt {
  font-family: var(--font-mono);
  white-space: nowrap;
}
</style>
