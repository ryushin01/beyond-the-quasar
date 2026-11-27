<script setup lang="ts">
import EarthPage from './EarthPage.vue'
</script>

<template>
  <Story title="pages/earth/EarthPage" :layout="{ type: 'single', iframe: true }">
    <Variant title="기본"><EarthPage /></Variant>
  </Story>
</template>
