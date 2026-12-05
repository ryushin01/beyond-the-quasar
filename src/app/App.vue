<script setup lang="ts">
import { useTitle } from '@vueuse/core'
import { computed, nextTick, ref, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { consumeRestoreTop } from './providers/router'
import { HistoireLauncher } from '@/features/open-histoire'
import { syncDocumentLanguage } from '@/shared/i18n'
import { ScrollTrigger, useRefreshOnDocumentWidth, useRefreshOnFontsLoaded } from '@/shared/motion'
import { Preloader } from '@/widgets/preloader'
import { RouteShutter } from '@/widgets/route-shutter'
import { SiteFooter } from '@/widgets/site-footer'
import { SiteHeader } from '@/widgets/site-header'
import { TargetCursor } from '@/widgets/target-cursor'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
// 첫 화면이 정해지기 전에는 화면 종류(관제 여부)를 몰라, 떠 있는 바로가기 버튼이 기본 자리에 그려졌다가 옮겨지며
// 레이아웃 이동(CLS)이 생깁니다. 첫 화면이 정해진 뒤에 그려 처음부터 맞는 자리에 나타나게 합니다.
const routeReady = ref(false)
void router.isReady().then(() => (routeReady.value = true))
syncDocumentLanguage()
useRefreshOnDocumentWidth()
useRefreshOnFontsLoaded()

useTitle(computed(() => t(String(route.meta.title ?? 'brand.name'))))
// 검색 결과에 화면마다 다른 설명이 나오도록 index.html의 설명을 화면에 맞게 바꿉니다.
watchEffect(() => {
  document.querySelector('meta[name="description"]')?.setAttribute('content', t(String(route.meta.description ?? 'descriptions.home')))
})

const shutter = ref<InstanceType<typeof RouteShutter>>()
const main = ref<HTMLElement>()
const firstRender = ref(true)

async function onLeave(_element: Element, done: () => void): Promise<void> {
  await shutter.value?.cover()
  done()
}

async function onEnter(_element: Element, done: () => void): Promise<void> {
  // 고정 구역의 높이가 정해진 뒤에 이전 위치로 돌아갑니다.
  await nextTick()
  ScrollTrigger.refresh()
  window.scrollTo(0, consumeRestoreTop())
  done()
  if (firstRender.value) {
    firstRender.value = false
    return
  }
  // 화면이 바뀌면 키보드·스크린리더 사용자의 위치를 본문 처음으로 옮깁니다.
  main.value?.focus({ preventScroll: true })
  await shutter.value?.reveal()
}

function skipToContent(): void {
  main.value?.focus()
}
</script>

<template>
  <a href="#main" class="skip-link" @click.prevent="skipToContent">{{ t('a11y.skip') }}</a>
  <SiteHeader />
  <main id="main" ref="main" tabindex="-1" class="main">
    <RouterView v-slot="{ Component, route: viewRoute }">
      <Transition :css="false" mode="out-in" @leave="onLeave" @enter="onEnter">
        <component :is="Component" :key="viewRoute.path" />
      </Transition>
    </RouterView>
  </main>
  <SiteFooter v-if="!route.meta.console" />
  <HistoireLauncher v-if="routeReady" :beside-panel="Boolean(route.meta.console)" />
  <RouteShutter ref="shutter" />
  <Preloader />
  <TargetCursor />
</template>

<style scoped>
.skip-link {
  position: fixed;
  top: 0.5rem;
  left: 0.5rem;
  z-index: 200;
  padding: 0.75rem 1rem;
  background: var(--ink);
  color: var(--paper);
  font-weight: 600;
  transform: translateY(-200%);
}

.skip-link:focus {
  transform: translateY(0);
}

.main {
  /* 화면 코드를 받는 동안 푸터가 위로 올라왔다 밀려나지 않게 합니다 */
  min-height: 100svh;
  padding-top: var(--chrome-height);
  outline: none;
}
</style>
