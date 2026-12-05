<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import { goToSection } from '@/shared/motion'

import { CHAPTERS, sectionId } from '../lib/chapters'

defineProps<{ active: number }>()

const { t } = useI18n()
</script>

<template>
  <nav class="rail" :aria-label="t('earth.chaptersLabel')">
    <ol class="rail__list">
      <li v-for="(chapter, index) in CHAPTERS" :key="chapter">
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
.rail {
  position: sticky;
  top: 50%;
  z-index: 4;
  width: fit-content;
  height: 0;
  margin-left: calc(var(--frame) - 3px);
}

.rail__list {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
  transform: translateY(-50%);
}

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

.rail__link:hover,
.rail__link--active {
  color: var(--earth-ink);
}

.rail__mark {
  width: 6px;
  height: 6px;
  background: currentcolor;
  opacity: 0;
  transition: opacity 0.33s linear;
}

.rail__link--active .rail__mark {
  opacity: 1;
}

@media (width <= 767px) {
  .rail {
    display: none;
  }
}
</style>
