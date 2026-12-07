<script setup lang="ts">
// Histoire 스토리입니다. HistoireLauncher 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 컴포넌트 문서로 가는 단추와 워프 전환 연출입니다. 화면 전체를 덮는 연출이라 iframe 안에서 띄웁니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import HistoireLauncher from './HistoireLauncher.vue'

// 스토리에서는 실제로 이동하지 않고 전환 연출만 확인하도록, 아무 일도 하지 않는 이동 함수를 넘깁니다.
const noop = (): void => {}
</script>

<template>
  <Story title="features/HistoireLauncher" :layout="{ type: 'single', iframe: true }">
    <Variant title="기본">
      <div style="height: 320px; background: #000"><HistoireLauncher href="#histoire" :navigate="noop" /></div>
    </Variant>
  </Story>
</template>
