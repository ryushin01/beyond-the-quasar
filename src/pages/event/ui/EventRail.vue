<script setup lang="ts">
// 이벤트 화면 왼쪽의 장 목차입니다. 지금 장을 표시하고, 누르면 그 장으로 이동합니다(넓은 화면 전용).
import { useI18n } from 'vue-i18n'

import { goToSection } from '@/shared/motion'

import { CHAPTERS, sectionId } from '../lib/chapters'

// active: 지금 장의 순번
defineProps<{ active: number }>()

const { t } = useI18n()
</script>

<template>
  <nav class="event__rail" :aria-label="t('event.chaptersLabel')">
    <ol class="event__rail-list">
      <li v-for="(chapter, index) in CHAPTERS" :key="chapter">
        <!-- 진짜 링크(#id)지만 누르면 부드러운 스크롤과 초점 이동을 직접 처리합니다. aria-current: "지금 여기" -->
        <a
          class="event__rail-link"
          :class="{ 'event__rail-link--active': active === index }"
          :href="`#${sectionId(chapter)}`"
          :aria-current="active === index ? 'location' : undefined"
          @click.prevent="goToSection(sectionId(chapter))"
        >
          <span class="event__rail-mark" aria-hidden="true" />
          {{ t(`event.chapters.${chapter}`) }}
        </a>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
/* 목차: 화면 세로 가운데에 붙어 따라옵니다. 높이를 0으로 두어 문서 흐름에 자리를 차지하지 않습니다. */
.event__rail {
  position: sticky;
  top: 50%;
  z-index: 3;
  width: fit-content;
  height: 0;
  margin-left: calc(var(--frame-inset) + 1rem);
}

/* 목록을 자기 높이의 절반만큼 올려 세로 가운데를 맞춥니다. */
.event__rail-list {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
  transform: translateY(-50%);
}

/* 목차 항목: 평소에는 흐리게 */
.event__rail-link {
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  min-height: 2.25rem;
  color: var(--hud-dim);
  font: 500 0.75rem var(--font-mono);
  text-decoration: none;
  text-transform: uppercase;
  transition: color 0.25s ease;
}

/* 호버하거나 지금 장이면 흰색 */
.event__rail-link:hover,
.event__rail-link--active {
  color: #fff;
}

/* 항목 앞의 작은 네모(테두리만) */
.event__rail-mark {
  width: 0.4375rem;
  height: 0.4375rem;
  border: 1px solid currentcolor;
  transition: background-color 0.25s ease;
}

/* 지금 장의 네모는 채웁니다. */
.event__rail-link--active .event__rail-mark {
  background: #fff;
}

/* 좁은 화면에서는 목차가 본문을 가리므로 숨기고, 순서대로 스크롤해 읽습니다. */
@media (width <= 899px) {
  .event__rail {
    display: none;
  }
}
</style>
