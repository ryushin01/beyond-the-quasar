<script setup lang="ts">
// 지도 오른쪽 위의 도구입니다: 평면/지구본 전환, 확대·축소.
import { symSharpAdd, symSharpRemove } from '@quasar/extras/material-symbols-sharp'
import { useI18n } from 'vue-i18n'

import type { MapMode } from '../lib/projection'

// mode: 지금 지도 모양(눌린 단추 표시용)
defineProps<{ mode: MapMode }>()
// mode: 모양을 바꿔 달라는 요청, zoom: 배율에 곱할 값
const emit = defineEmits<{ mode: [mode: MapMode]; zoom: [factor: number] }>()

const { t } = useI18n()
</script>

<template>
  <div class="map__tools">
    <!-- 모양 전환: 둘 중 하나가 눌린 상태(aria-pressed)입니다. -->
    <div class="map__group" role="group" :aria-label="t('control.projection')">
      <button type="button" class="map__btn map__btn--text" :aria-pressed="mode === 'flat'" @click="emit('mode', 'flat')">
        {{ t('control.flat') }}
      </button>
      <button type="button" class="map__btn map__btn--text" :aria-pressed="mode === 'globe'" @click="emit('mode', 'globe')">
        {{ t('control.globe') }}
      </button>
    </div>
    <!-- 확대(1.5배)와 축소(1/1.5배). 아이콘만 있어 aria-label로 이름을 줍니다. -->
    <div class="map__group">
      <button type="button" class="map__btn" :aria-label="t('control.zoomIn')" @click="emit('zoom', 1.5)">
        <q-icon :name="symSharpAdd" size="1.125rem" />
      </button>
      <button type="button" class="map__btn" :aria-label="t('control.zoomOut')" @click="emit('zoom', 1 / 1.5)">
        <q-icon :name="symSharpRemove" size="1.125rem" />
      </button>
    </div>
  </div>
</template>

<style scoped>
/* 도구 묶음: 지도 오른쪽 위 */
.map__tools {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  display: flex;
  gap: 0.5rem;
}

/* 단추 묶음 하나(테두리 상자) */
.map__group {
  display: flex;
  background: var(--paper);
  border: 1px solid var(--line-strong);
}

/* 단추(2.5rem) */
.map__btn {
  display: inline-grid;
  place-items: center;
  min-width: 2.5rem;
  height: 2.5rem;
  background: transparent;
  border: 0;
  color: var(--ink);
  cursor: pointer;
}

/* 글자 단추 */
.map__btn--text {
  padding: 0 0.75rem;
  font: 500 0.8125rem var(--font-sans);
}

/* 호버 */
.map__btn:hover {
  background: var(--raised);
}

/* 눌린 단추: 색 뒤집기 */
.map__btn[aria-pressed='true'] {
  background: var(--ink);
  color: var(--paper);
}
</style>
