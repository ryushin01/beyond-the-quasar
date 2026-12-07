<script setup lang="ts">
// 접안렌즈(망원경으로 들여다본) 화면입니다. 일식은 해와 그것을 가리는 달을, 월식은 달과 지구 그림자를 SVG 원으로 그립니다.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { EclipseId, EyepieceDisk, EyepieceScene } from '@/entities/sky'

// id: 일식인지 월식인지, scene: 그릴 원판들, fov: 시야 지름(도). 주지 않으면 1.6°
const { id, scene, fov = 1.6 } = defineProps<{ id: EclipseId; scene: EyepieceScene; fov?: number }>()

const { t } = useI18n()
// 십자선의 눈금 간격(도)
const TICK_STEP = 0.1

// 도 단위를 "시야 반지름이 1인" SVG 좌표로 바꾸는 배율
const scale = computed(() => 2 / fov)
// 원판 하나를 SVG 원의 속성(cx, cy, r)으로. 화면은 아래로 갈수록 y가 커지므로 부호를 뒤집습니다(북쪽이 위).
const place = (disk: EyepieceDisk) => ({ cx: disk.x * scale.value, cy: -disk.y * scale.value, r: disk.radius * scale.value })

// 따라가는 천체(일식: 해, 월식: 달)와 가리는 것들. 없는 것은 null
const tracked = computed(() => place(scene.tracked))
const occluder = computed(() => (scene.occluder ? place(scene.occluder) : null))
const umbra = computed(() => (scene.umbra ? place(scene.umbra) : null))
const penumbra = computed(() => (scene.penumbra ? place(scene.penumbra) : null))
// 천체가 지평선 아래에 있는지(그러면 화면을 어둡게 덮고 안내를 띄움)
const belowHorizon = computed(() => scene.altitude < 0)
// 십자선 눈금의 위치들: 가운데(0)를 뺀 0.1° 간격
const ticks = computed(() => {
  const count = Math.floor(fov / 2 / TICK_STEP)
  return Array.from({ length: count * 2 + 1 }, (_, index) => (index - count) * TICK_STEP * scale.value).filter(
    (value) => Math.abs(value) > 0.01,
  )
})
// 화면 낭독기용 이름
const label = computed(() => t(id === 'solarEclipse' ? 'observatory.eclipse.eyepieceSolar' : 'observatory.eclipse.eyepieceLunar'))
</script>

<template>
  <figure class="eyepiece">
    <svg class="eyepiece__view" viewBox="-1.08 -1.08 2.16 2.16" role="img" :aria-label="label">
      <!-- defs: 이름을 붙여 두고 쓰는 것들. 해·빛무리·달의 그라디언트와, 그림을 잘라 낼 모양(clipPath) 두 개 -->
      <defs>
        <radialGradient id="eyepiece-sun">
          <stop offset="0" stop-color="#fffdf6" />
          <stop offset="0.7" stop-color="#fff1c8" />
          <stop offset="1" stop-color="#f3b862" />
        </radialGradient>
        <radialGradient id="eyepiece-glow">
          <stop offset="0.4" stop-color="rgb(255 236 190 / 0.5)" />
          <stop offset="1" stop-color="rgb(255 236 190 / 0)" />
        </radialGradient>
        <radialGradient id="eyepiece-moon" cx="0.42" cy="0.38">
          <stop offset="0" stop-color="#e9e6df" />
          <stop offset="1" stop-color="#8e8a82" />
        </radialGradient>
        <clipPath id="eyepiece-field"><circle r="1" /></clipPath>
        <clipPath id="eyepiece-moon-clip"><circle :cx="tracked.cx" :cy="tracked.cy" :r="tracked.r" /></clipPath>
      </defs>

      <!-- 검은 시야. 그 안의 그림은 시야 원 밖으로 나가지 않게 자릅니다. -->
      <circle r="1" fill="#000" />
      <g clip-path="url(#eyepiece-field)">
        <!-- 일식: 빛무리 → 해 → 해를 가리는 검은 달 -->
        <template v-if="id === 'solarEclipse'">
          <circle :cx="tracked.cx" :cy="tracked.cy" :r="tracked.r * 1.9" fill="url(#eyepiece-glow)" />
          <circle :cx="tracked.cx" :cy="tracked.cy" :r="tracked.r" fill="url(#eyepiece-sun)" />
          <circle v-if="occluder" :cx="occluder.cx" :cy="occluder.cy" :r="occluder.r" fill="#030303" />
        </template>
        <!-- 월식: 달 → 달 위에만 드리우는 그림자(달 모양으로 잘라 냄) → 그림자의 가장자리 점선 -->
        <template v-else>
          <circle :cx="tracked.cx" :cy="tracked.cy" :r="tracked.r" fill="url(#eyepiece-moon)" />
          <g clip-path="url(#eyepiece-moon-clip)">
            <circle v-if="penumbra" :cx="penumbra.cx" :cy="penumbra.cy" :r="penumbra.r" fill="rgb(0 0 0 / 0.38)" />
            <circle v-if="umbra" :cx="umbra.cx" :cy="umbra.cy" :r="umbra.r" fill="rgb(92 24 10 / 0.88)" />
          </g>
          <circle v-if="umbra" :cx="umbra.cx" :cy="umbra.cy" :r="umbra.r" class="eyepiece__shadow-edge" />
          <circle
            v-if="penumbra"
            :cx="penumbra.cx"
            :cy="penumbra.cy"
            :r="penumbra.r"
            class="eyepiece__shadow-edge eyepiece__shadow-edge--soft"
          />
        </template>

        <!-- 십자선(가운데는 비움)과 눈금 -->
        <g class="eyepiece__reticle">
          <line x1="-1" x2="-0.12" y1="0" y2="0" />
          <line x1="0.12" x2="1" y1="0" y2="0" />
          <line y1="-1" y2="-0.12" x1="0" x2="0" />
          <line y1="0.12" y2="1" x1="0" x2="0" />
          <line v-for="tick in ticks" :key="`x${tick}`" :x1="tick" :x2="tick" y1="-0.025" y2="0.025" />
          <line v-for="tick in ticks" :key="`y${tick}`" :y1="tick" :y2="tick" x1="-0.025" x2="0.025" />
        </g>
        <!-- 지평선 아래면 어둡게 덮습니다. -->
        <rect v-if="belowHorizon" x="-1" y="-1" width="2" height="2" fill="rgb(0 0 0 / 0.72)" />
      </g>

      <!-- 접안렌즈 테두리 두 겹, 방위 글자(북 위, 동 왼쪽), 지평선 아래 안내 -->
      <circle r="1" class="eyepiece__rim" />
      <circle r="1.04" class="eyepiece__rim eyepiece__rim--outer" />
      <text y="-0.9" class="eyepiece__mark">N</text>
      <text x="-0.9" y="0.02" class="eyepiece__mark">E</text>
      <text v-if="belowHorizon" y="0.02" class="eyepiece__notice">{{ t('observatory.eclipse.belowHorizon') }}</text>
    </svg>
    <figcaption class="eyepiece__caption">
      <span>{{ t('observatory.eclipse.fov', { n: fov.toFixed(1) }) }}</span>
      <span>{{ t('observatory.eclipse.altitude') }} {{ scene.altitude.toFixed(1) }}°</span>
    </figcaption>
  </figure>
</template>

<style scoped>
/* figure의 기본 바깥 여백 지우기 */
.eyepiece {
  margin: 0;
}

/* 그림: 최대 26rem, 가운데에 */
.eyepiece__view {
  display: block;
  width: 100%;
  max-width: 26rem;
  margin-inline: auto;
}

/* 십자선과 눈금(붉은 선) */
.eyepiece__reticle line {
  stroke: rgb(255 80 60 / 75%);
  stroke-width: 0.006;
}

/* 본그림자의 가장자리(점선) */
.eyepiece__shadow-edge {
  fill: none;
  stroke: rgb(255 120 90 / 50%);
  stroke-width: 0.006;
  stroke-dasharray: 0.02 0.02;
}

/* 반그림자의 가장자리는 옅게 */
.eyepiece__shadow-edge--soft {
  stroke: rgb(255 255 255 / 25%);
}

/* 안쪽 테두리 */
.eyepiece__rim {
  fill: none;
  stroke: #2a2a30;
  stroke-width: 0.02;
}

/* 바깥 테두리(두껍고 어둡게) */
.eyepiece__rim--outer {
  stroke: #111114;
  stroke-width: 0.06;
}

/* 방위 글자 */
.eyepiece__mark {
  fill: rgb(255 80 60 / 85%);
  font: 600 0.06px var(--font-mono);
  text-anchor: middle;
}

/* 지평선 아래 안내 */
.eyepiece__notice {
  fill: #fff;
  font: 600 0.08px var(--font-sans);
  text-anchor: middle;
}

/* 그림 설명: 시야(왼쪽)와 고도(오른쪽) */
.eyepiece__caption {
  display: flex;
  justify-content: space-between;
  max-width: 26rem;
  margin: 0.75rem auto 0;
  color: var(--muted);
  font: 500 0.75rem var(--font-mono);
}
</style>
