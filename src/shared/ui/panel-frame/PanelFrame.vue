<script setup lang="ts">
// 제목 줄이 달린 패널 틀입니다. 관제 화면의 각 패널이 이 틀 안에 내용을 넣습니다.
// useId: 컴포넌트마다 겹치지 않는 id를 만들어 주는 Vue 3.5 기능입니다.
import { useId } from 'vue'

// title: 패널 제목, code: 제목 옆의 작은 기호(선택)
defineProps<{ title: string; code?: string }>()
// 제목 요소의 id. section이 "내 이름은 이 제목"이라고 가리키는 데 씁니다.
const headingId = useId()
</script>

<template>
  <section class="panel" :aria-labelledby="headingId">
    <!-- 위 section의 aria-labelledby: 화면 낭독기가 이 구역을 제목으로 부르게 합니다. -->
    <header class="panel-head">
      <h2 :id="headingId" class="panel__title">{{ title }}</h2>
      <!-- 이름 있는 slot: 부모가 제목 옆에 단추를 넣을 수 있습니다. 넣지 않으면 code를 보여 줍니다. -->
      <slot name="actions">
        <span v-if="code" class="label-mono" aria-hidden="true">{{ code }}</span>
      </slot>
    </header>
    <!-- 기본 slot: 패널 내용 -->
    <slot />
  </section>
</template>

<style scoped>
/* 세로로 쌓는 상자. min-height: 0은 flex 자식이 내용보다 작아질 수 있게 해 안쪽 스크롤이 되게 합니다. */
.panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  position: relative;
}

/* 패널 제목 글자 */
.panel__title {
  margin: 0;
  font: 600 0.8125rem/1.3 var(--font-sans);
  letter-spacing: 0.01em;
  color: var(--ink);
}
</style>
