<script setup lang="ts">
// 관측 대상 목록입니다. 종류로 거를 수 있고, 대상마다 지금 고도를 보여 줍니다. 누르면 그 대상을 고릅니다.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { useObserver } from '@/entities/observer'
import { equatorialToHorizontal, TARGETS, type TargetKind } from '@/entities/sky'
import { ToggleChip } from '@/shared/ui'

// date: 고도를 계산할 시각, selectedId: 지금 고른 대상
const { date, selectedId } = defineProps<{ date: Date; selectedId: string }>()
defineEmits<{ select: [id: string] }>()

const { t } = useI18n()
const observer = useObserver()

// 거를 수 있는 종류들
const KINDS: TargetKind[] = ['quasar', 'galaxy', 'nebula', 'cluster']
// 고른 종류. null이면 전체
const kind = ref<TargetKind | null>(null)

// 보여 줄 줄들: 종류로 거른 뒤, 대상마다 지금 고도를 계산해 붙입니다.
const rows = computed(() =>
  TARGETS.filter((target) => !kind.value || target.kind === kind.value).map((target) => ({
    ...target,
    altitude: equatorialToHorizontal(target.ra, target.dec, date, observer.site).altitude,
  })),
)
</script>

<template>
  <div class="targets">
    <!-- 종류 칩: 하나만 고르는 방식(전체 / 퀘이사 / 은하 / 성운 / 성단) -->
    <div class="targets__chips">
      <ToggleChip :label="t('observatory.kindAll')" :pressed="kind === null" @toggle="kind = null" />
      <ToggleChip v-for="item in KINDS" :key="item" :label="t(`kinds.${item}`)" :pressed="kind === item" @toggle="kind = item" />
    </div>
    <ul class="targets__list">
      <li v-for="row in rows" :key="row.id">
        <button type="button" class="targets__item" :aria-pressed="row.id === selectedId" @click="$emit('select', row.id)">
          <span class="targets__name">{{ row.name }}</span>
          <span class="targets__kind">{{ t(`kinds.${row.kind}`) }} · {{ row.magnitude.toFixed(1) }} mag</span>
          <!-- 지평선 위면 고도를, 아래면 "지평선 아래"를 흐리게 보여 줍니다. -->
          <span class="targets__alt" :class="{ 'targets__alt--below': row.altitude < 0 }">
            {{ row.altitude >= 0 ? t('observatory.altitudeNow', { n: Math.round(row.altitude) }) : t('observatory.belowHorizon') }}
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
/* 종류 칩 줄 */
.targets__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--line);
}

/* 목록 기본 모양 지우기 */
.targets__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

/* 대상 한 줄: 이름·종류(왼쪽), 고도(오른쪽) */
.targets__item {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.125rem 0.75rem;
  width: 100%;
  padding: 0.625rem 1rem;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--line);
  color: var(--ink);
  text-align: left;
  cursor: pointer;
  transition:
    padding-left 0.3s var(--ease-out),
    background-color 0.15s ease;
}

/* 호버하면 살짝 들여 씁니다. */
.targets__item:hover {
  padding-left: 1.375rem;
}

/* 초점 테두리를 안쪽으로 */
.targets__item:focus-visible {
  outline-offset: -3px;
}

/* 고른 대상: 왼쪽에 신호색 막대 */
.targets__item[aria-pressed='true'] {
  background: var(--raised);
  box-shadow: inset 4px 0 0 var(--signal);
  padding-left: 1.375rem;
}

/* 대상 이름 */
.targets__name {
  font-weight: 700;
  font-size: 0.9375rem;
}

/* 종류와 등급 */
.targets__kind {
  grid-column: 1;
  color: var(--muted);
  font-size: 0.75rem;
}

/* 고도: 오른쪽 칸에서 두 줄을 차지하고 세로 가운데에 */
.targets__alt {
  grid-column: 2;
  grid-row: 1 / span 2;
  align-self: center;
  font: 500 0.75rem var(--font-mono);
}

/* 지평선 아래면 흐리게 */
.targets__alt--below {
  color: var(--muted);
}
</style>
