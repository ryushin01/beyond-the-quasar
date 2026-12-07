<script setup lang="ts">
// 머리글의 검색 단추와, 누르면(또는 Ctrl/⌘+K) 열리는 명령 팔레트 대화상자입니다.
import { symSharpSearch } from '@quasar/extras/material-symbols-sharp'
import { useEventListener } from '@vueuse/core'
// useTemplateRef: 템플릿에서 ref="body"로 표시한 요소·컴포넌트를 가져옵니다(Vue 3.5).
import { ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import CommandPaletteBody from './CommandPaletteBody.vue'

const { t } = useI18n()
// 대화상자가 열려 있는지
const open = ref(false)
// 팔레트 본문 컴포넌트. 열렸을 때 입력란에 초점을 주려고 가져옵니다.
// InstanceType<typeof 컴포넌트>: 그 컴포넌트가 defineExpose로 내놓은 것(focus)의 타입을 얻습니다.
const body = useTemplateRef<InstanceType<typeof CommandPaletteBody>>('body')
// 단축키 표시를 맥(⌘K)과 그 밖(Ctrl K)으로 나눕니다.
const isMac = /mac/i.test(navigator.userAgent)

// 문서 어디서든 Ctrl+K 또는 ⌘+K를 누르면 팔레트를 엽니다(다시 누르면 닫음).
// 수정 키(Ctrl/⌘)가 있는 단축키라 글자 입력이나 음성 입력과 부딪히지 않습니다(KWCAG 6.1.4).
useEventListener(document, 'keydown', (event: KeyboardEvent) => {
  if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') {
    // 브라우저 기본 동작(주소창 검색 등)을 막습니다.
    event.preventDefault()
    open.value = !open.value
  }
})
</script>

<template>
  <!-- aria-haspopup·aria-expanded: "대화상자를 여는 단추"이고 지금 열려 있는지를 화면 낭독기에 알립니다. -->
  <button
    type="button"
    class="trigger"
    aria-haspopup="dialog"
    :aria-expanded="open"
    aria-keyshortcuts="Control+K Meta+K"
    @click="open = true"
  >
    <q-icon :name="symSharpSearch" size="1.125rem" />
    <span class="trigger__label">{{ t('palette.open') }}</span>
    <kbd class="trigger__key" aria-hidden="true">{{ isMac ? '⌘K' : 'Ctrl K' }}</kbd>
  </button>

  <!-- q-dialog: 초점 가두기, Esc로 닫기, 닫힌 뒤 단추로 초점 복귀를 Quasar가 처리합니다. @show는 다 열린 뒤에 납니다. -->
  <q-dialog
    v-model="open"
    :aria-label="t('palette.label')"
    position="top"
    transition-show="fade"
    transition-hide="fade"
    @show="body?.focus()"
  >
    <CommandPaletteBody ref="body" class="palette-offset" @close="open = false" />
  </q-dialog>
</template>

<style scoped>
/* 검색 단추: 아이콘·글자·단축키를 한 줄로. 누르는 영역은 최소 2.75rem(44px) */
.trigger {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  min-width: 2.75rem;
  min-height: 2.75rem;
  justify-content: center;
  padding: 0 0.5rem;
  background: transparent;
  border: 0;
  color: var(--ink);
  font: 500 0.8125rem var(--font-sans);
  cursor: pointer;
}

/* 마우스를 올리면 신호색 */
.trigger:hover {
  color: var(--signal-text);
}

/* 단축키 표시(작은 테두리 상자) */
.trigger__key {
  padding: 0.0625rem 0.3125rem;
  border: 1px solid var(--line-strong);
  color: var(--muted);
  font: 400 0.6875rem var(--font-mono);
}

/* 팔레트를 화면 맨 위에서 12vh 내려 둡니다. */
.palette-offset {
  margin-top: 12vh;
}

/* 좁은 화면에서는 아이콘만 남깁니다. */
@media (width <= 860px) {
  /* 글자를 화면에서만 숨깁니다(1px로 줄이고 잘라 냄). 화면 낭독기는 그대로 읽어 단추 이름이 유지됩니다. */
  .trigger__label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  /* 단축키 표시는 아예 숨깁니다. */
  .trigger__key {
    display: none;
  }
}
</style>
