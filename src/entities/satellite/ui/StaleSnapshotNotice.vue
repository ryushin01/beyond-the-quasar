<script setup lang="ts">
// 궤도 스냅샷이 오래됐을 때 보여 주는 한 줄 경고입니다.
import { useI18n } from 'vue-i18n'

// days: 스냅샷을 받은 지 며칠 지났는지
defineProps<{ days: number }>()

const { t } = useI18n()
</script>

<template>
  <p class="stale-notice" role="status">
    <!-- role="status": 화면 전환 없이 나타나는 안내를 화면 낭독기가 읽어 주게 합니다. -->
    {{ t('control.staleSnapshot', { n: days }) }}
  </p>
</template>

<style scoped>
/* 왼쪽에 경고색 세로줄을 둔 작은 고정폭 글자 */
.stale-notice {
  margin: 0;
  padding: 0.5rem 0.625rem;
  border-left: 3px solid var(--alert);
  color: var(--alert);
  font: 400 0.75rem/1.4 var(--font-mono);
}
</style>
