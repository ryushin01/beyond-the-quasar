<script setup lang="ts">
// 위성을 관심 목록에 넣고 빼는 별 모양 단추입니다.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { useWatchlist, type Satellite } from '@/entities/satellite'

// Pick<Satellite, 'noradId' | 'name'>: 위성 정보 가운데 번호와 이름만 있으면 된다는 뜻입니다(꼭 필요한 것만 요구).
const { satellite } = defineProps<{ satellite: Pick<Satellite, 'noradId' | 'name'> }>()

const { t } = useI18n()
const watchlist = useWatchlist()
// 이 위성이 관심 목록에 있는지
const watched = computed(() => watchlist.has(satellite.noradId))
</script>

<template>
  <button
    type="button"
    class="watch"
    :class="{ 'watch--on': watched }"
    :aria-label="t('watch.toggle', { name: satellite.name })"
    :aria-pressed="watched"
    @click.stop="watchlist.toggle(satellite.noradId)"
  >
    <!-- @click.stop(위): 클릭이 부모(카드 전체 버튼 등)로 퍼지지 않게 막습니다. -->
    <!-- 별: 색뿐 아니라 "채워졌는지"로도 상태를 구분합니다(색만으로 정보를 전하지 않기). -->
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        d="M12 3l2.7 5.9 6.3.7-4.7 4.3 1.3 6.3L12 17.1 6.4 20.2l1.3-6.3L3 9.6l6.3-.7z"
        :fill="watched ? 'currentColor' : 'none'"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linejoin="miter"
      />
    </svg>
  </button>
</template>

<style scoped>
/* 별 단추(2rem 정사각형) */
.watch {
  display: inline-grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  flex: none;
  padding: 0;
  background: transparent;
  border: 0;
  color: var(--muted);
  cursor: pointer;
  transition:
    color 0.15s ease,
    transform 0.4s var(--ease-out);
}

/* 마우스를 올리면 별이 36°(별 꼭짓점 하나만큼) 돕니다. */
.watch:hover {
  color: var(--ink);
  transform: rotate(36deg);
}

/* 관심 위성이면 신호색 */
.watch--on {
  color: var(--signal-text);
}
</style>
