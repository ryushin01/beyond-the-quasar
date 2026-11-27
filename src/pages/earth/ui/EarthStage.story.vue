<script setup lang="ts">
import EarthStage from './EarthStage.vue'

const scenes = ['궤도', '관측', '연결', '정밀', '목적', '유산']
</script>

<template>
  <Story title="pages/earth/EarthStage">
    <Variant v-for="(name, index) in scenes" :key="name" :title="name">
      <div style="position: relative; height: 480px"><EarthStage :active="index" /></div>
    </Variant>
  </Story>
</template>
