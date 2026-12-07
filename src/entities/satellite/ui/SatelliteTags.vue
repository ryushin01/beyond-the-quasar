<script setup lang="ts">
// 위성의 분류·궤도·운영 주체·겸용 여부를 작은 태그로 보여 줍니다.
import { useI18n } from 'vue-i18n'

import type { Satellite } from '../model/types'

// compact: 운영 주체 태그를 뺀 짧은 모양
// inline: <ul> 대신 <span>으로 그립니다. 버튼 안처럼 목록 요소를 둘 수 없는 곳에서 씁니다(HTML 규칙).
defineProps<{ satellite: Satellite; compact?: boolean; inline?: boolean }>()
// t: 번역, te: 그 번역 키가 있는지 확인(translation exists)
const { t, te } = useI18n()
</script>

<template>
  <component :is="inline ? 'span' : 'ul'" class="tags">
    <!-- <component :is>: 조건에 따라 태그 이름을 바꿔 그리는 Vue 기능입니다. 첫 태그는 분류(군사면 경고색) -->
    <component :is="inline ? 'span' : 'li'" class="tag" :class="{ 'tag--mil': satellite.category === 'military' }">{{
      t(`categories.${satellite.category}`)
    }}</component>
    <!-- 궤도 종류(LEO 등은 번역하지 않는 약어) -->
    <component :is="inline ? 'span' : 'li'" class="tag">{{ satellite.orbit }}</component>
    <!-- 운영 주체: 번역이 있으면 번역, 없으면 코드 그대로 -->
    <component :is="inline ? 'span' : 'li'" v-if="!compact && satellite.owner" class="tag">{{
      te(`owners.${satellite.owner}`) ? t(`owners.${satellite.owner}`) : satellite.owner
    }}</component>
    <!-- 군·민 겸용 -->
    <component :is="inline ? 'span' : 'li'" v-if="satellite.dualUse" class="tag">{{ t('filter.dualUseTag') }}</component>
  </component>
</template>

<style scoped>
/* 태그 묶음: 가로로 늘어놓고 자리가 모자라면 줄을 바꿉니다. 목록 기본 모양(점·여백)은 지웁니다. */
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* 태그 하나: 얇은 테두리의 작은 고정폭 글자 */
.tag {
  padding: 0.0625rem 0.375rem;
  border: 1px solid var(--line-strong);
  color: var(--ink);
  font: 500 0.6875rem/1.4 var(--font-mono);
}

/* 군사 태그는 경고색 */
.tag--mil {
  border-color: var(--alert);
  color: var(--alert);
}
</style>
