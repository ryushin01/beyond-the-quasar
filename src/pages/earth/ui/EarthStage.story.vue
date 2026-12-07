<script setup lang="ts">
// Histoire 스토리입니다. EarthStage 컴포넌트를 컴포넌트 문서 사이트에서 따로 띄워 봅니다(bun run story:dev).
// 「우주에서 지구를 보다」의 WebGL 배경입니다. 장(章)마다 달라지는 장면을 하나씩 봅니다.
// 아래 템플릿의 <Story>가 문서의 한 항목, <Variant> 하나가 "상태 하나"입니다. 시각 회귀 테스트가 변형마다 화면을 찍어 비교합니다.
import EarthStage from './EarthStage.vue'

// 장 이름. 순서(index)가 곧 장면 번호(active)입니다.
const scenes = ['궤도', '관측', '연결', '정밀', '목적', '유산']
</script>

<template>
  <Story title="pages/earth/EarthStage">
    <Variant v-for="(name, index) in scenes" :key="name" :title="name">
      <div style="position: relative; height: 480px"><EarthStage :active="index" /></div>
    </Variant>
  </Story>
</template>
