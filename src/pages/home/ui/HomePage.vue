<script setup lang="ts">
// 홈 화면입니다. 첫 화면 → 오늘 밤 하늘 → 선언문 → 분류 카드 → 두 축 → 화면 목차 → 현황판 순서로 구역을 쌓습니다.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { useSatelliteCatalog } from '@/entities/satellite'
import { useSmoothScroll } from '@/shared/motion'
import { HomeHero } from '@/widgets/home-hero'
import { HomeManifesto } from '@/widgets/home-manifesto'
import { HomeProgress } from '@/widgets/home-progress'
import { LiveBoard } from '@/widgets/live-board'
import { OrbitAxes } from '@/widgets/orbit-axes'
import { PlateDeck } from '@/widgets/plate-deck'
import { SystemsIndex } from '@/widgets/systems-index'

import ConstellationSky from './ConstellationSky.vue'

// 부드러운 스크롤을 켭니다.
useSmoothScroll()
const { t } = useI18n()
// 위성 목록(여러 구역이 함께 씀)
const { satellites } = useSatelliteCatalog()

// 진행 표시의 칸들. id는 아래 구역 요소의 id와 같아야 합니다. 언어가 바뀌면 이름도 바뀌도록 computed로 둡니다.
const stops = computed(() => [
  { id: 'stop-sky', label: t('home.stopSky') },
  { id: 'stop-light', label: t('home.stopLight') },
  { id: 'stop-assets', label: t('home.stopAssets') },
  { id: 'stop-axes', label: t('home.stopAxes') },
  { id: 'stop-systems', label: t('home.stopSystems') },
  { id: 'stop-board', label: t('home.stopBoard') },
])
</script>

<template>
  <div>
    <HomeProgress :stops="stops" />
    <HomeHero />
    <!-- 구역마다 바깥 div에 id와 tabindex="-1"을 줍니다. 진행 표시에서 이동할 때 초점을 이 요소로 옮기기 위해서입니다(-1: 탭 순서에는 넣지 않음).
         화면을 붙잡는(pin) 구역은 GSAP이 안쪽 요소를 감싸 길이를 늘리므로, 전체 길이를 재려면 바깥 요소를 기준으로 삼아야 합니다. -->
    <div id="stop-sky" class="home__stop" tabindex="-1"><ConstellationSky /></div>
    <div id="stop-light" class="home__stop" tabindex="-1"><HomeManifesto /></div>
    <div id="stop-assets" class="home__stop" tabindex="-1"><PlateDeck :satellites="satellites" /></div>
    <div id="stop-axes" class="home__stop" tabindex="-1"><OrbitAxes :satellites="satellites" /></div>
    <div id="stop-systems" class="home__stop" tabindex="-1"><SystemsIndex /></div>
    <div id="stop-board" class="home__stop" tabindex="-1"><LiveBoard :satellites="satellites" /></div>
  </div>
</template>

<style scoped>
/* 코드로 초점을 옮긴 구역(화면 전체 크기)에는 초점 테두리를 그리지 않습니다. 사용자가 직접 초점을 줄 수 없는 요소(tabindex="-1")라 괜찮습니다. */
.home__stop:focus {
  outline: none;
}
</style>
