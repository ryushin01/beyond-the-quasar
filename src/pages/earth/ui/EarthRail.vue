<script setup lang="ts">
// 화면 왼쪽의 장 목차입니다. 지금 장을 표시하고, 누르면 그 장으로 이동합니다(넓은 화면 전용).
import { useI18n } from 'vue-i18n'

import { goToSection } from '@/shared/motion'

import { CHAPTERS, sectionId } from '../lib/chapters'

// active: 지금 장의 순번
defineProps<{ active: number }>()

const { t } = useI18n()
</script>

<template>
  <nav class="rail" :aria-label="t('earth.chaptersLabel')">
    <ol class="rail__list">
      <li v-for="(chapter, index) in CHAPTERS" :key="chapter">
        <!-- 진짜 링크(#id)지만 누르면 부드러운 스크롤과 초점 이동을 직접 처리합니다. aria-current: "지금 여기" -->
        <a
          class="rail__link"
          :class="{ 'rail__link--active': active === index }"
          :href="`#${sectionId(chapter)}`"
          :aria-current="active === index ? 'location' : undefined"
          @click.prevent="goToSection(sectionId(chapter))"
        >
          <span class="rail__mark" aria-hidden="true" />{{ t(`earth.chapters.${chapter}`) }}
        </a>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
/* 목차: 화면 세로 가운데에 붙어 따라옵니다. 높이를 0으로 두어 문서 흐름에 자리를 차지하지 않습니다. */
.rail {
  position: sticky;
  top: 50%;
  z-index: 4;
  width: fit-content;
  height: 0;
  margin-left: calc(var(--frame) - 3px);
}

/* 목록을 자기 높이의 절반만큼 올려 세로 가운데를 맞춥니다. */
.rail__list {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
  transform: translateY(-50%);
}

/* 목차 항목: 평소에는 흐리게 */
.rail__link {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: calc(10 * var(--u) + 1px);
  min-height: calc(34.8 * var(--u));
  color: rgb(213 224 255 / 32%);
  font: 400 calc(12 * var(--u)) / 0.9 var(--earth-sans);
  letter-spacing: 0.24em;
  text-decoration: none;
  text-transform: uppercase;
  transition: color 0.33s linear;
}

/* 호버하거나 지금 장이면 또렷하게 */
.rail__link:hover,
.rail__link--active {
  color: var(--earth-ink);
}

/* 항목 앞의 작은 네모: 평소에는 투명 */
.rail__mark {
  width: 6px;
  height: 6px;
  background: currentcolor;
  opacity: 0;
  transition: opacity 0.33s linear;
}

/* 지금 장에만 네모가 보입니다. */
.rail__link--active .rail__mark {
  opacity: 1;
}

/* 좁은 화면에서는 목차를 숨깁니다(글 위의 머리표가 대신함). */
@media (width <= 767px) {
  .rail {
    display: none;
  }
}
</style>
