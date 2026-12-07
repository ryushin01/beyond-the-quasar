<script setup lang="ts">
// 지도 왼쪽 아래의 범례(기호 설명)입니다.
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <ul class="map__legend">
    <!-- 기호(span)는 장식이라 낭독기에서 숨기고, 옆의 글자만 읽게 합니다. -->
    <li><span class="key key--tracked" aria-hidden="true" />{{ t('control.legendTracked') }}</li>
    <li><span class="key key--mil" aria-hidden="true" />{{ t('control.legendMilitary') }}</li>
    <li><span class="key key--other" aria-hidden="true" />{{ t('control.legendOther') }}</li>
    <li><span class="key key--site" aria-hidden="true" />{{ t('control.legendSite') }}</li>
    <li><span class="key key--track" aria-hidden="true" />{{ t('control.legendTrack') }}</li>
    <li><span class="key key--night" aria-hidden="true" />{{ t('control.legendNight') }}</li>
  </ul>
</template>

<style scoped>
/* 범례 상자: 지도 왼쪽 아래에 띄웁니다. 좁으면 줄바꿈 */
.map__legend {
  position: absolute;
  left: 0.75rem;
  bottom: 0.75rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.75rem;
  margin: 0;
  padding: 0.375rem 0.625rem;
  max-width: calc(100% - 1.5rem);
  background: var(--paper);
  border: 1px solid var(--line);
  list-style: none;
  font: 400 0.6875rem var(--font-mono);
}

/* 기호와 글자를 한 줄로 */
.map__legend li {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
}

/* 기호의 기본 크기(8px 네모). 아래에서 모양을 바꿉니다. */
.key {
  display: inline-block;
  width: 8px;
  height: 8px;
}

/* 추적 위성: 테두리 있는 신호색 원 */
.key--tracked {
  background: var(--signal);
  border-radius: 50%;
  box-shadow: 0 0 0 1px var(--ink);
}

/* 군사 위성: 45° 돌린 네모(마름모) */
.key--mil {
  background: var(--alert);
  transform: rotate(45deg);
}

/* 그 밖의 위성: 작은 원 */
.key--other {
  background: var(--ink);
  border-radius: 50%;
  width: 5px;
  height: 5px;
}

/* 지상국: 속이 빈 네모 */
.key--site {
  border: 1.5px solid var(--ink);
}

/* 밤 지역 */
.key--night {
  background: var(--night);
  box-shadow: inset 0 0 0 1px var(--line-strong);
}

/* 궤적: 점선(높이 0인 상자의 위쪽 테두리) */
.key--track {
  width: 14px;
  height: 0;
  border-top: 2px dashed var(--signal);
}
</style>
