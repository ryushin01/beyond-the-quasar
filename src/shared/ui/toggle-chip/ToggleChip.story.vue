<script setup lang="ts">
// Histoire 스토리입니다. ToggleChip 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 켜고 끄는 필터 단추입니다. 눌러서 바뀌는 것을 볼 수 있게 상태를 ref로 둡니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import { ref } from 'vue'

import ToggleChip from './ToggleChip.vue'

// 선택된 것과 선택되지 않은 것
const on = ref(true)
const off = ref(false)
</script>

<template>
  <Story title="shared/ToggleChip">
    <Variant title="선택">
      <ToggleChip label="군사" :count="66" :pressed="on" tone="alert" @toggle="on = !on" />
    </Variant>
    <Variant title="미선택">
      <ToggleChip label="항법" :count="28" :pressed="off" @toggle="off = !off" />
    </Variant>
  </Story>
</template>
