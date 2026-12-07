<script setup lang="ts">
// 앱의 뼈대입니다. 머리글·본문(화면이 바뀌는 자리)·바닥글과, 화면 전체에 걸친 장치(문서 단추, 전환 셔터, 프리로더, 조준 커서)를 놓습니다.
// useTitle: 문서 제목(<title>)을 반응형 값에 맞춰 주는 VueUse 함수
import { useTitle } from '@vueuse/core'
import { computed, nextTick, ref, useTemplateRef, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

// [주의] 라우터를 다른 모듈(특히 @/shared/motion의 GSAP ScrollTrigger)보다 먼저 가져옵니다. 순서를 바꾸면 안 됩니다.
// 라우터는 만들어질 때 history.scrollRestoration을 'manual'(스크롤 복원을 앱이 직접 함)로 바꾸고,
// ScrollTrigger는 자기가 준비될 때의 값을 기억했다가 위치를 다시 계산할 때마다 그 값으로 되돌립니다.
// ScrollTrigger가 먼저 준비되면 'auto'를 기억해, 뒤로 가기 때 브라우저의 자동 복원과 앱의 복원이 부딪혀 맨 위로 돌아갑니다
// (E2E "뒤로 가면 이전 스크롤 위치로 돌아온다"가 확인).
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
// 첫 화면이 정해졌는지. 그 전에는 화면 종류(관제인지)를 몰라, 떠 있는 문서 단추가 기본 자리에 그려졌다가 옮겨지며
// 레이아웃 이동(CLS)이 생깁니다. 첫 화면이 정해진 뒤에 그려 처음부터 맞는 자리에 나타나게 합니다.
const routeReady = ref(false)
void router.isReady().then(() => (routeReady.value = true))
// <html lang>과 저장된 언어를 맞추고, 문서 폭·글꼴이 바뀌면 스크롤 연출 위치를 다시 계산합니다.
syncDocumentLanguage()
useRefreshOnDocumentWidth()
useRefreshOnFontsLoaded()

// 화면마다 고유한 문서 제목. 라우트의 meta.title(번역 키)을 번역해 씁니다.
useTitle(computed(() => t(String(route.meta.title ?? 'brand.name'))))
// 검색 결과에 화면마다 다른 설명이 나오도록 <meta name="description">도 화면에 맞게 바꿉니다.
watchEffect(() => {
  document.querySelector('meta[name="description"]')?.setAttribute('content', t(String(route.meta.description ?? 'descriptions.home')))
})

// 화면 전환 셔터(cover·reveal 함수를 가진 컴포넌트)와 본문 요소
const shutter = useTemplateRef<InstanceType<typeof RouteShutter>>('shutter')
const main = useTemplateRef<HTMLElement>('main')
// 첫 화면인지(첫 화면에는 전환 연출과 초점 이동을 하지 않음)
const firstRender = ref(true)

// 이전 화면이 떠날 때: 셔터가 화면을 다 덮은 뒤에 done()을 불러 화면을 바꾸게 합니다.
async function onLeave(_element: Element, done: () => void): Promise<void> {
  await shutter.value?.cover()
  done()
}

// 새 화면이 들어올 때
async function onEnter(_element: Element, done: () => void): Promise<void> {
  // 새 화면이 DOM에 그려져 고정 구역의 높이가 정해진 뒤에, 스크롤 연출 위치를 다시 계산하고 스크롤 위치를 맞춥니다
  // (뒤로 가기면 이전 위치, 아니면 맨 위).
  await nextTick()
  ScrollTrigger.refresh()
  window.scrollTo(0, consumeRestoreTop())
  done()
  if (firstRender.value) {
    firstRender.value = false
    return
  }
  // 화면이 바뀌면 키보드·화면 낭독기 사용자의 위치를 본문 처음으로 옮깁니다(preventScroll: 방금 맞춘 스크롤을 건드리지 않게).
  main.value?.focus({ preventScroll: true })
  await shutter.value?.reveal()
}

// "본문 바로가기" 링크: 머리글을 건너뛰고 본문으로 초점을 옮깁니다.
function skipToContent(): void {
  main.value?.focus()
}
</script>

<template>
  <!-- 본문 바로가기: 평소에는 화면 밖에 있다가 키보드 초점을 받으면 나타납니다. -->
  <a href="#main" class="skip-link" @click.prevent="skipToContent">{{ t('a11y.skip') }}</a>
  <SiteHeader />
  <!-- tabindex="-1": 코드로 초점을 줄 수 있게 합니다(탭 순서에는 넣지 않음). -->
  <main id="main" ref="main" tabindex="-1" class="main">
    <!-- RouterView가 지금 주소에 맞는 화면 컴포넌트를 넘겨줍니다. Transition으로 감싸 떠날 때·들어올 때 셔터 연출을 붙입니다.
         :css="false"는 CSS 전환 대신 자바스크립트 훅만 쓴다는 뜻이고, mode="out-in"은 이전 화면이 다 나간 뒤 새 화면이 들어온다는 뜻입니다.
         :key를 경로로 주어 같은 화면에서 쿼리만 바뀔 때는 전환하지 않습니다. -->
    <RouterView v-slot="{ Component, route: viewRoute }">
      <Transition :css="false" mode="out-in" @leave="onLeave" @enter="onEnter">
        <component :is="Component" :key="viewRoute.path" />
      </Transition>
    </RouterView>
  </main>
  <!-- 관제 화면(meta.console)은 화면 높이에 꽉 찬 콘솔이라 바닥글을 두지 않습니다. -->
  <SiteFooter v-if="!route.meta.console" />
  <HistoireLauncher v-if="routeReady" :beside-panel="Boolean(route.meta.console)" />
  <RouteShutter ref="shutter" />
  <Preloader />
  <TargetCursor />
</template>

<style scoped>
/* 본문 바로가기: 화면 위쪽 밖으로 밀어 두었다가 */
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

/* 초점을 받으면 내려옵니다. */
.skip-link:focus {
  transform: translateY(0);
}

/* 본문: 화면 코드를 받는 동안 바닥글이 위로 올라왔다 밀려나지 않게 최소 높이를 주고, 고정 머리글 높이만큼 위를 비웁니다.
   코드로 초점을 주는 요소라 초점 테두리는 그리지 않습니다. */
.main {
  min-height: 100svh;
  padding-top: var(--chrome-height);
  outline: none;
}
</style>
