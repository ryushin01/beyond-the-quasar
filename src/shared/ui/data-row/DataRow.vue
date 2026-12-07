<script setup lang="ts">
// "이름 — 값" 한 줄을 보여 주는 가장 작은 표시용 컴포넌트입니다. <dl> 안에서 씁니다.
// defineProps: 부모가 넘겨줄 값(props)의 이름과 타입을 선언합니다. ?가 붙은 것은 생략할 수 있습니다.
defineProps<{ label: string; value?: string | number | null }>()
</script>

<template>
  <div class="data-row">
    <!-- dt: 항목 이름 -->
    <dt class="label-mono">{{ label }}</dt>
    <dd class="data-row__value">
      <!-- slot: 부모가 내용을 직접 넣을 수 있는 자리. 넣지 않으면 value를, value도 없으면 줄표를 보여 줍니다. -->
      <slot>{{ value ?? '—' }}</slot>
    </dd>
  </div>
</template>

<style scoped>
/* scoped: 이 스타일은 이 컴포넌트의 요소에만 적용됩니다. */

/* 한 줄: 이름은 왼쪽, 값은 오른쪽 끝으로 벌리고 글자 밑선(baseline)을 맞춥니다. */
.data-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 1rem;
  padding: 0.5rem 1rem;
  border-bottom: 1px solid var(--line);
}

/* 값: 고정폭 글꼴 + tabular-nums로 숫자 폭을 같게 해, 값이 바뀌어도 글자가 흔들리지 않습니다. */
.data-row__value {
  margin: 0;
  font: 500 0.875rem var(--font-mono);
  font-variant-numeric: tabular-nums;
  text-align: right;
  color: var(--ink);
}
</style>
