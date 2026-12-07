<script setup lang="ts">
// 눌러서 켜고 끄는 칩 모양 단추입니다(필터 등).
// label: 글자, pressed: 켜짐 여부, count: 옆에 보일 숫자(선택), tone: 'alert'면 경고색
defineProps<{ label: string; pressed: boolean; count?: number; tone?: 'default' | 'alert' }>()
// defineEmits: 이 컴포넌트가 부모에게 보내는 이벤트를 선언합니다. toggle은 넘기는 값이 없습니다([]).
defineEmits<{ toggle: [] }>()
</script>

<template>
  <button
    type="button"
    class="chip"
    :class="{ 'chip--on': pressed, 'chip--alert': tone === 'alert' }"
    :aria-pressed="pressed"
    @click="$emit('toggle')"
  >
    <!-- 위 button의 aria-pressed: 화면 낭독기에 "눌린 상태인 토글 단추"임을 알립니다. -->
    <span>{{ label }}</span>
    <!-- count가 0일 수도 있으므로 "값이 있는지"는 undefined와 비교합니다. -->
    <span v-if="count !== undefined" class="chip__count">{{ count }}</span>
  </button>
</template>

<style scoped>
/* 기본(꺼짐) 모양: 투명 바탕에 테두리 */
.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2.25rem;
  padding: 0.25rem 0.75rem;
  background: transparent;
  border: 1px solid var(--line-strong);
  color: var(--ink);
  font: 500 0.8125rem/1.2 var(--font-sans);
  cursor: pointer;

  /* 색이 바뀔 때 0.18초 동안 부드럽게 */
  transition:
    background-color 0.18s ease,
    color 0.18s ease,
    border-color 0.18s ease;
}

/* 마우스를 올리면 테두리를 진하게 */
.chip:hover {
  border-color: var(--ink);
}

/* 켜짐: 바탕과 글자색을 뒤집습니다. */
.chip--on {
  background: var(--ink);
  border-color: var(--ink);
  color: var(--paper);
}

/* 경고 톤 + 켜짐: 경고색 바탕에 검은 글자 */
.chip--alert.chip--on {
  background: var(--alert);
  border-color: var(--alert);
  color: #000;
}

/* 숫자: 고정폭 글꼴로 조금 흐리게 */
.chip__count {
  font: 400 0.75rem var(--font-mono);
  opacity: 0.85;
}
</style>
