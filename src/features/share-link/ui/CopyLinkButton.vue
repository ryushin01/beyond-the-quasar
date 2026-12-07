<script setup lang="ts">
// 지금 주소를 클립보드에 복사하는 단추입니다. 필터와 고른 위성이 주소에 담겨 있어, 주소만 복사하면 같은 화면을 공유할 수 있습니다.
import { symSharpLink } from '@quasar/extras/material-symbols-sharp'
// useTimeoutFn: 정해진 시간 뒤에 함수를 한 번 부르고, 컴포넌트가 사라지면 알아서 취소해 주는 VueUse 함수입니다.
import { useTimeoutFn } from '@vueuse/core'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
// "복사했습니다" 같은 안내 글
const message = ref('')
// 3초 뒤 안내를 지우는 타이머. immediate: false → 만들 때 바로 시작하지 않고 start()를 부를 때 시작합니다.
const { start: clearLater } = useTimeoutFn(() => (message.value = ''), 3000, { immediate: false })

// 주소를 복사하고 결과를 알려 줍니다.
async function copy(): Promise<void> {
  try {
    // 클립보드 쓰기는 비동기이고, 권한이 없거나 보안 연결(https)이 아니면 실패할 수 있습니다.
    await navigator.clipboard.writeText(window.location.href)
    message.value = t('share.copied')
  } catch {
    message.value = t('share.failed')
  }
  // start()는 돌고 있던 타이머를 취소하고 새로 시작합니다(연달아 눌러도 마지막 누름 기준 3초).
  clearLater()
}
</script>

<template>
  <span class="share">
    <button type="button" class="share__btn" @click="copy">
      <q-icon :name="symSharpLink" size="1rem" />
      {{ t('share.copy') }}
    </button>
    <!-- role="status": 글이 바뀌면 화면 낭독기가 읽어 줍니다. -->
    <span class="share__status" role="status">{{ message }}</span>
  </span>
</template>

<style scoped>
/* 단추와 안내 글을 한 줄로 */
.share {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

/* 작은 테두리 단추 */
.share__btn {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  min-height: 2rem;
  padding: 0 0.5rem;
  background: transparent;
  border: 1px solid var(--line-strong);
  color: var(--ink);
  font: 500 0.75rem var(--font-sans);
  cursor: pointer;
}

/* 마우스를 올리면 색을 뒤집습니다. */
.share__btn:hover {
  background: var(--ink);
  color: var(--paper);
}

/* 안내 글(신호색) */
.share__status {
  color: var(--signal-text);
  font: 500 0.75rem var(--font-sans);
}
</style>
