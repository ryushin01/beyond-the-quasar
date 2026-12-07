<script setup lang="ts">
// Histoire 스토리입니다. FovSimulator 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 딥스카이 화각 시뮬레이터입니다. 종류가 다른 대상 넷(넘치는 은하, 작은 성운, 성단, 점으로 보이는 퀘이사)을 봅니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import { TARGETS } from '@/entities/sky'

import FovSimulator from './FovSimulator.vue'

// 이름으로 대상을 찾습니다. 목록에 없으면 첫 대상을 씁니다.
const pick = (id: string) => TARGETS.find((target) => target.id === id) ?? TARGETS[0]!
</script>

<template>
  <Story title="widgets/FovSimulator">
    <Variant title="은하(넘침)"><FovSimulator :target="pick('m31')" /></Variant>
    <Variant title="성운(작게 찍힘)"><FovSimulator :target="pick('m57')" /></Variant>
    <Variant title="성단"><FovSimulator :target="pick('m45')" /></Variant>
    <Variant title="퀘이사(점)"><FovSimulator :target="pick('3c273')" /></Variant>
  </Story>
</template>
