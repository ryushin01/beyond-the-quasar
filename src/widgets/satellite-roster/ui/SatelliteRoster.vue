<script setup lang="ts">
// 관제 화면 왼쪽의 위성 명단입니다. 이름을 누르면 그 위성을 추적합니다(지도에서 고르는 것의 키보드 대안이기도 함).
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { SatelliteTags, useTracking, type Satellite } from '@/entities/satellite'
import { useSatelliteFilter } from '@/features/filter-satellites'
import { WatchToggle } from '@/features/watch-satellite'

const { satellites } = defineProps<{ satellites: Satellite[] }>()

const { t } = useI18n()
const store = useSatelliteFilter()
const tracking = useTracking()

// 필터를 통과한 위성들
const visible = computed(() => store.apply(satellites))
</script>

<template>
  <div class="roster">
    <p class="roster__count" role="status">{{ t('filter.result', { n: visible.length }) }}</p>
    <p v-if="!visible.length" class="roster__empty">{{ t('filter.empty') }}</p>
    <ul v-else class="roster__list">
      <li v-for="satellite in visible" :key="satellite.noradId" class="roster__row">
        <!-- 추적 단추. 지금 추적 중이면 눌린 상태(aria-pressed)입니다. -->
        <button
          type="button"
          class="roster__item"
          :aria-pressed="tracking.trackedId === satellite.noradId"
          @click="tracking.trackedId = satellite.noradId"
        >
          <span class="roster__name">{{ satellite.name }}</span>
          <span class="roster__id">{{ satellite.noradId }}</span>
          <!-- 버튼 안에는 목록(ul)을 둘 수 없어 태그를 span으로 그립니다(inline). -->
          <SatelliteTags :satellite="satellite" compact inline class="roster__tags" />
        </button>
        <!-- 버튼 안에 버튼을 넣을 수 없으므로(HTML 규칙), 관심 단추는 형제로 두고 CSS로 줄 오른쪽 아래에 겹칩니다. -->
        <WatchToggle class="roster__watch" :satellite="satellite" />
      </li>
    </ul>
  </div>
</template>

<style scoped>
/* 명단: 개수는 위에 고정, 목록은 남는 높이를 채움 */
.roster {
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex: 1;
}

/* 결과 개수 */
.roster__count {
  margin: 0;
  padding: 0.5rem 1rem;
  border-bottom: 1px solid var(--line);
  color: var(--muted);
  font: 500 0.75rem var(--font-mono);
}

/* 결과가 없을 때 */
.roster__empty {
  margin: 0;
  padding: 1rem;
  font-size: 0.875rem;
}

/* 목록: 넘치면 안에서 스크롤 */
.roster__list {
  flex: 1;
  min-height: 0;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

/* 한 줄(관심 단추를 겹쳐 놓기 위한 기준) */
.roster__row {
  position: relative;
}

/* 관심 단추: 줄의 오른쪽 아래 */
.roster__watch {
  position: absolute;
  right: 0.5rem;
  bottom: 0.375rem;
}

/* 추적 단추: 이름·번호(윗줄), 태그(아랫줄). 오른쪽은 관심 단추 자리만큼 비웁니다. */
.roster__item {
  position: relative;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.25rem 0.5rem;
  width: 100%;
  padding: 0.625rem 2.75rem 0.625rem 1rem;
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--line);
  color: var(--ink);
  text-align: left;
  cursor: pointer;
  transition:
    padding-left 0.3s var(--ease-out),
    background-color 0.15s ease;
}

/* 호버하면 살짝 들여 쓰고 바탕을 밝게 */
.roster__item:hover {
  padding-left: 1.375rem;
  background: var(--raised);
}

/* 초점 테두리를 안쪽으로 */
.roster__item:focus-visible {
  outline-offset: -3px;
}

/* 추적 중인 줄: 왼쪽에 신호색 막대 */
.roster__item[aria-pressed='true'] {
  padding-left: 1.375rem;
  background: var(--raised);
  box-shadow: inset 4px 0 0 var(--signal);
}

/* 위성 이름 */
.roster__name {
  font-weight: 600;
  font-size: 0.875rem;
  line-height: 1.3;
}

/* NORAD 번호 */
.roster__id {
  color: var(--muted);
  font: 400 0.75rem var(--font-mono);
}

/* 태그는 두 칸을 모두 차지 */
.roster__tags {
  grid-column: 1 / -1;
}
</style>
