<script setup lang="ts">
// Histoire 스토리입니다. CommitGalaxy 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 커밋 은하수의 3D 그림입니다. 실제 스냅샷 대신 견본 저장소 둘(COMMIT_FIXTURES)을 넘겨, 언제 열어도 같은 내용이 보이게 합니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import { ref } from 'vue'

import { COMMIT_FIXTURES } from '@/entities/commit'

import CommitGalaxy from './CommitGalaxy.vue'

// 두 번째 변형에서 처음부터 골라 둘 행성계(첫 번째 저장소)
const selected = ref<number | null>(0)
</script>

<template>
  <Story title="widgets/CommitGalaxy">
    <Variant title="은하 전체"><CommitGalaxy :systems="COMMIT_FIXTURES" /></Variant>
    <Variant title="행성계를 고름"><CommitGalaxy v-model:selected="selected" :systems="COMMIT_FIXTURES" /></Variant>
  </Story>
</template>
