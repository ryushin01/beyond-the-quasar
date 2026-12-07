<script setup lang="ts">
// 없는 주소로 들어왔을 때 보이는 화면입니다.
import { useI18n } from 'vue-i18n'

import { ROUTES } from '@/shared/config'

const { t } = useI18n()
</script>

<template>
  <div class="missing">
    <!-- 큰 "404"는 장식이라 낭독기에서 숨기고, 제목(h1)이 상황을 알려 줍니다. -->
    <p class="missing__code display" aria-hidden="true">{{ t('notFound.code') }}</p>
    <h1 class="missing__title">{{ t('notFound.title') }}</h1>
    <RouterLink :to="ROUTES.home" class="missing__link">{{ t('notFound.back') }}</RouterLink>
  </div>
</template>

<style scoped>
/* 세로로 쌓고 왼쪽 정렬 */
.missing {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1.5rem;
  padding: clamp(3rem, 8vw, 7rem) var(--margin);
}

/* 아주 큰 숫자 */
.missing__code {
  margin: 0;
  font-size: clamp(6rem, 28vw, 24rem);
}

/* 안내 제목 */
.missing__title {
  margin: 0;
  font-size: clamp(1.5rem, 3vw, 2.5rem);
  font-weight: 800;
  line-height: 1.2;
}

/* 홈으로 가는 링크(누르는 높이 44px) */
.missing__link {
  min-height: 2.75rem;
  display: inline-flex;
  align-items: center;
  font-weight: 600;
}
</style>
