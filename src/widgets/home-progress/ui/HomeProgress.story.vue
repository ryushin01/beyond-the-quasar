<script setup lang="ts">
// Histoire 스토리입니다. HomeProgress 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 홈의 구역 진행 바입니다. 진행 바가 가리킬 구역 세 개를 스토리 안에 만들어 둡니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import HomeProgress from './HomeProgress.vue'

// 구역의 id와 이름. 아래 템플릿이 같은 id로 화면 높이만 한 칸을 만듭니다.
const stops = [
  { id: 'story-a', label: '빛' },
  { id: 'story-b', label: '궤도 자산' },
  { id: 'story-c', label: '상황판' },
]
</script>

<template>
  <Story title="widgets/HomeProgress">
    <Variant title="기본">
      <div v-for="stop in stops" :id="stop.id" :key="stop.id" tabindex="-1" style="height: 100vh; padding: 2rem">{{ stop.label }}</div>
      <HomeProgress :stops="stops" />
    </Variant>
  </Story>
</template>
