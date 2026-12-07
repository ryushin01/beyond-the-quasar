<script setup lang="ts">
// 카탈로그의 위성 타일 한 장입니다. 어두운 칸 위에 선 도식, 큰 임무 코드, 이름, 태그를 보여 줍니다.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { formatNumber } from '@/shared/lib'

import type { Satellite } from '../model/types'
import SatelliteGlyph from './SatelliteGlyph.vue'
import SatelliteTags from './SatelliteTags.vue'

// 보여 줄 위성(구조 분해해도 반응성이 유지됩니다, Vue 3.5)
const { satellite } = defineProps<{ satellite: Satellite }>()
// open: 타일을 눌러 상세를 열어 달라고 부모에게 알리는 이벤트
defineEmits<{ open: [] }>()

// t: 번역 함수. 템플릿에서 $t 대신 이것을 씁니다(프로젝트 규칙).
const { t } = useI18n()
// 마우스가 올라와 있는지. 올라오면 도식이 돌고 큰 임무 코드가 밝아집니다.
const hovered = ref(false)

// 대표 고도: 원지점과 근지점의 평균. 둘 중 하나라도 모르면 null
const altitude = computed(() => {
  const { apogeeKm, perigeeKm } = satellite
  return apogeeKm !== null && perigeeKm !== null ? (apogeeKm + perigeeKm) / 2 : null
})
// 군사 위성인지(강조색을 주황으로 바꿈)
const military = computed(() => satellite.category === 'military')
</script>

<template>
  <article class="plate" :class="{ 'plate--military': military }" @pointerenter="hovered = true" @pointerleave="hovered = false">
    <!-- 위 article의 pointerenter/leave: 마우스·펜이 들어오고 나갈 때 hovered를 바꿔 도식 회전을 켜고 끕니다. -->
    <!-- 윗줄: 분류 코드 / NORAD 번호 / 부모가 넣는 단추(관심 표시 등) -->
    <p class="plate__top">
      <span class="plate__code">{{ t(`categoryCodes.${satellite.category}`) }}</span>
      <span class="plate__meta">
        <span class="plate__id">#{{ satellite.noradId }}</span>
        <span class="plate__actions"><slot name="actions" /></span>
      </span>
    </p>
    <!-- 임무 선 도식 -->
    <SatelliteGlyph class="plate__glyph" :mission="satellite.mission" :spin="hovered" :tone="military ? 'alert' : 'signal'" />
    <div class="plate__bottom">
      <!-- 큰 임무 코드는 장식이라 낭독기에서 숨깁니다(아래 설명 줄에 임무 이름이 다시 나옴). -->
      <p class="plate__mission" aria-hidden="true">{{ t(`missionCodes.${satellite.mission}`) }}</p>
      <h3 class="plate__name">
        <!-- 진짜 버튼은 이름 하나지만, CSS(::after)로 눌리는 영역을 타일 전체로 넓힙니다. -->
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
/* 타일 본체: 어두운 칸 위에 파란 선 도식과 큰 회색 이름을 세로로 배치합니다(참고: EnduroSat 위성 목록).
   container-type: 타일 자신의 폭을 기준(cqi 단위)으로 안쪽 글자 크기를 정할 수 있게 합니다. */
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

/* 위쪽 2px 선: 평소에는 폭 0(scaleX(0))이다가 호버하면 왼쪽부터 차오릅니다. */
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

/* 마우스를 올리거나 안쪽에 키보드 초점이 있으면 바탕을 조금 밝게 */
.plate:hover,
.plate:focus-within {
  background: var(--tile-hover, #15181d);
}

/* 위쪽 선을 끝까지 채웁니다. */
.plate:hover::before,
.plate:focus-within::before {
  transform: scaleX(1);
}

/* :has → 안쪽 버튼이 키보드 초점을 받으면 타일 전체에 초점 테두리를 그립니다. */
.plate:has(.plate__button:focus-visible) {
  outline: 2px solid var(--tile-accent, #00a1ff);
  outline-offset: -2px;
}

/* 군사 위성은 강조색을 주황으로 바꿉니다(CSS 변수만 바꾸면 아래 규칙들이 따라옴). */
.plate--military {
  --tile-accent: #fc6a18;
}

/* 윗줄: 분류 코드(왼쪽)와 번호·단추(오른쪽) */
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

/* 군사 위성의 분류 코드는 주황 */
.plate--military .plate__code {
  color: #fc6a18;
}

/* 번호와 단추를 한 줄로 */
.plate__meta {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

/* 부모가 넣은 단추: 타일 전체를 덮는 버튼 영역보다 위(z-index)에 두어 따로 누를 수 있게 합니다. */
.plate__actions {
  position: relative;
  z-index: 2;
  display: inline-flex;
  margin: -0.5rem -0.5rem -0.5rem 0;
}

/* 선 도식: 은은한 파란 빛(drop-shadow)을 두릅니다. */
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

/* 군사 위성의 도식은 주황 */
.plate--military .plate__glyph {
  color: #fc6a18;
  filter: drop-shadow(0 0 6px rgb(252 106 24 / 30%));
}

/* 호버하면 도식이 밝아지고 살짝 커집니다. */
.plate:hover .plate__glyph {
  color: #00a1ff;
  transform: scale(1.06);
}

/* 군사 위성 + 호버 */
.plate--military:hover .plate__glyph {
  color: #ff8a45;
}

/* 아랫부분: 임무 코드·이름·설명·태그를 세로로 */
.plate__bottom {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

/* 큰 회색 임무 코드: 타일 폭의 19%(19cqi)를 따라 커지되 2~3.5rem 사이로 제한(clamp)합니다. */
.plate__mission {
  margin: 0;
  color: #a7b2bf;
  font: 600 clamp(2rem, 19cqi, 3.5rem) / 0.9 var(--catalog-sans, var(--font-display));
  letter-spacing: -0.03em;
  text-transform: uppercase;
  white-space: nowrap;
  transition: color 0.35s ease;
}

/* 호버하면 흰색으로 */
.plate:hover .plate__mission {
  color: #fff;
}

/* 위성 이름 */
.plate__name {
  margin: 0;
  color: #a7b2bf;
  font: 500 1.125rem/1.2 var(--catalog-sans, var(--font-sans));
  letter-spacing: -0.03em;
  transition: color 0.35s ease;
}

/* 호버하면 이름도 흰색으로 */
.plate:hover .plate__name {
  color: #fff;
}

/* all: unset → 버튼의 기본 모양(테두리·바탕·글꼴)을 모두 지우고 글자처럼 보이게 합니다. */
.plate__button {
  all: unset;
  cursor: pointer;
}

/* 버튼의 눌리는 영역을 넓힙니다. 타일이 overflow: hidden이라 타일 밖으로는 넘치지 않습니다. */
.plate__button::after {
  content: '';
  position: absolute;
  inset: -100vh;
}

/* 임무 이름과 고도 */
.plate__desc {
  margin: 0 0 0.25rem;
  color: #68717d;
  font: 500 0.8125rem/1.35 var(--catalog-sans, var(--font-sans));
}

/* 고도 숫자는 고정폭 글꼴, 줄바꿈 없이 */
.plate__alt {
  font-family: var(--font-mono);
  white-space: nowrap;
}
</style>
