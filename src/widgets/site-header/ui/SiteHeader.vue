<script setup lang="ts">
// 사이트 머리글입니다: 맨 위 안내 띠(UTC 시계 포함), 로고, 주 메뉴, 검색·설정 단추, 좁은 화면용 전체 화면 메뉴.
import { symSharpClose, symSharpMenu } from '@quasar/extras/material-symbols-sharp'
// useEventListener·useIntervalFn: 이벤트와 타이머를 걸고, 컴포넌트가 사라지면 알아서 정리해 줍니다(직접 지우는 코드가 필요 없음).
import { useEventListener, useIntervalFn } from '@vueuse/core'
import { onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import { CommandPalette } from '@/features/command-palette'
import { SitePreferences } from '@/features/site-preferences'
import { ROUTES } from '@/shared/config'
import { formatUtc } from '@/shared/lib'
import { EASE, gsap, useMotionPreference } from '@/shared/motion'
import { ScrambleText } from '@/shared/ui'

const { t } = useI18n()
const { enabled } = useMotionPreference()

// 주 메뉴 항목. key는 번역 키, code는 앞에 붙는 장식 번호입니다.
const links = [
  { to: ROUTES.control, key: 'nav.control', code: '01' },
  { to: ROUTES.catalog, key: 'nav.catalog', code: '02' },
  { to: ROUTES.observatory, key: 'nav.observatory', code: '03' },
  { to: ROUTES.earth, key: 'nav.earth', code: '04' },
  { to: ROUTES.event, key: 'nav.event', code: '05' },
  { to: ROUTES.galaxy, key: 'nav.galaxy', code: '06' },
]

// 안내 띠에 보일 UTC 시각(1초마다 갱신)
const utc = ref(formatUtc(new Date()))
// 좁은 화면용 메뉴가 열려 있는지
const menuOpen = ref(false)
const root = useTemplateRef<HTMLElement>('root')

// 스크롤한 만큼 머리글이 줄어듭니다. 0~160px 스크롤을 0~1로 바꿔 CSS 변수 --shrink에 넣으면,
// CSS가 그 값으로 높이·로고 크기·바탕 투명도를 계산합니다. 스크롤 위치에 정비례하므로 멈추면 함께 멈춥니다.
// (ref로 만들지 않고 스타일에 바로 써서, 스크롤할 때마다 컴포넌트가 다시 그려지지 않게 합니다.)
function onScroll(): void {
  const progress = Math.min(1, window.scrollY / 160)
  root.value?.style.setProperty('--shrink', String(progress))
}

useIntervalFn(() => (utc.value = formatUtc(new Date())), 1000)
useEventListener(window, 'scroll', onScroll, { passive: true })
// 처음 위치(새로 고침으로 중간에서 시작한 경우 등)도 반영합니다.
onMounted(onScroll)

// 메뉴가 다 열린 뒤: 항목이 아래에서 차례로 올라옵니다.
function onMenuShow(): void {
  if (!enabled.value) return
  gsap.from('.menu__link-inner', { yPercent: 110, duration: 0.8, stagger: 0.07, ease: EASE.out })
}
</script>

<template>
  <header ref="root" class="header">
    <!-- 안내 띠: 분류 표시, 시뮬레이션 안내, UTC 시계. 시계는 매초 바뀌어 낭독기가 계속 읽지 않게 숨깁니다. -->
    <p class="banner">
      <span class="banner__code">{{ t('banner.classification') }}</span>
      <span class="banner__notice">{{ t('banner.notice') }}</span>
      <time class="banner__clock" aria-hidden="true">UTC {{ utc }}</time>
    </p>
    <div class="bar">
      <!-- 로고: 링크 이름은 aria-label이 맡고, 사진(alt="")과 글자는 장식으로 둡니다. width·height를 적어 불러오는 동안 자리가 밀리지 않게 합니다. -->
      <RouterLink :to="ROUTES.home" class="logo" :aria-label="t('brand.name')">
        <img class="logo__dot" src="/brand/logo.jpg" alt="" width="24" height="24" />
        <span class="logo__text" aria-hidden="true">Beyond<br />the Quasar</span>
      </RouterLink>

      <!-- 넓은 화면용 주 메뉴 -->
      <nav class="nav" :aria-label="t('nav.main')">
        <ul class="nav__list">
          <li v-for="link in links" :key="link.to">
            <RouterLink :to="link.to" class="nav__link">
              <span class="nav__code" aria-hidden="true">{{ link.code }}</span>
              <ScrambleText :text="t(link.key)" />
            </RouterLink>
          </li>
        </ul>
      </nav>

      <div class="bar__end">
        <CommandPalette />
        <SitePreferences />
        <!-- 좁은 화면에서만 보이는 메뉴 단추 -->
        <button
          type="button"
          class="burger"
          :aria-label="t('nav.open')"
          aria-haspopup="dialog"
          :aria-expanded="menuOpen"
          @click="menuOpen = true"
        >
          <q-icon :name="symSharpMenu" size="1.5rem" />
        </button>
      </div>
    </div>

    <!-- 전체 화면 메뉴. q-dialog가 초점 가두기·Esc 닫기·닫힌 뒤 단추로 초점 복귀를 처리합니다. -->
    <q-dialog v-model="menuOpen" :aria-label="t('nav.main')" maximized transition-show="fade" transition-hide="fade" @show="onMenuShow">
      <div class="menu">
        <button type="button" class="menu__close" :aria-label="t('nav.close')" @click="menuOpen = false">
          <q-icon :name="symSharpClose" size="1.75rem" />
        </button>
        <nav :aria-label="t('nav.main')">
          <ul class="menu__list">
            <li v-for="link in links" :key="link.to" class="menu__item">
              <!-- 항목을 누르면 이동하면서 메뉴를 닫습니다. -->
              <RouterLink :to="link.to" class="menu__link" @click="menuOpen = false">
                <span class="menu__link-inner"
                  ><span class="nav__code" aria-hidden="true">{{ link.code }}</span> {{ t(link.key) }}</span
                >
              </RouterLink>
            </li>
          </ul>
        </nav>
      </div>
    </q-dialog>
  </header>
</template>

<style scoped>
/* 머리글: 화면 위에 고정합니다. 높이가 줄어들어도 문서 높이와 스크롤 위치가 바뀌지 않도록 문서 흐름에서 뺀 것입니다.
   바탕은 스크롤할수록(--shrink) 불투명해지고, 뒤 화면을 흐리게 비춥니다(backdrop-filter). */
.header {
  --shrink: 0;

  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 50;
  background: color-mix(in srgb, var(--paper) calc(70% + 30% * var(--shrink)), transparent);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--line);
}

/* 맨 위 안내 띠 */
.banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  min-height: var(--banner-height);
  margin: 0;
  padding: 0 var(--margin);
  border-bottom: 1px solid var(--line);
  font: 500 0.6875rem/1.2 var(--font-mono);
}

/* 분류 표시(신호색) */
.banner__code {
  color: var(--signal-text);
  white-space: nowrap;
}

/* 안내 문구: 남는 폭을 차지하고, 넘치면 말줄임표 */
.banner__notice {
  color: var(--muted);
  flex: 1;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* UTC 시계(숫자 폭 고정) */
.banner__clock {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* 좁은 화면에서는 안내 문구와 시계를 숨깁니다. */
@media (width <= 720px) {
  .banner__notice,
  .banner__clock {
    display: none;
  }
}

/* 로고·메뉴·단추가 놓이는 줄. 높이가 --shrink에 따라 기본 높이에서 3.25rem까지 줄어듭니다. */
.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  height: calc(var(--header-height) - (var(--header-height) - 3.25rem) * var(--shrink));
  padding: 0 var(--margin);
}

/* 로고 링크. 스크롤하면 12%까지 작아집니다. */
.logo {
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  text-decoration: none;
  transform-origin: left center;
  transform: scale(calc(1 - 0.12 * var(--shrink)));
}

/* 로고 사진: 퀘이사 상상도(ESO)를 원으로 잘라 씁니다. 불러오기 전에는 신호색 원이 보입니다. */
.logo__dot {
  display: block;
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 50%;
  object-fit: cover;
  background: var(--signal);
  box-shadow: 0 0 1.25rem color-mix(in srgb, var(--signal) 70%, transparent);
  transition: transform 0.5s var(--ease-out);
}

/* 호버하면 사진이 커집니다. */
.logo:hover .logo__dot {
  transform: scale(1.35);
}

/* 로고 글자 */
.logo__text {
  font: 800 0.875rem/1.02 var(--font-display);
  font-stretch: 112%;
  letter-spacing: -0.01em;
  text-transform: uppercase;
}

/* 주 메뉴 목록(가로) */
.nav__list {
  display: flex;
  gap: clamp(1rem, 3vw, 2.75rem);
  margin: 0;
  padding: 0;
  list-style: none;
}

/* 메뉴 링크(누르는 높이 44px) */
.nav__link {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2.75rem;
  font-weight: 600;
  font-size: 0.9375rem;
  text-decoration: none;
}

/* 밑줄: 평소에는 폭 0이고 오른쪽 기준으로 줄어듭니다. */
.nav__link::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0.375rem;
  height: 2px;
  background: currentcolor;
  transform: scaleX(0);
  transform-origin: right;
  transition: transform 0.45s var(--ease-out);
}

/* 호버하거나 지금 화면이면(router-link-active) 왼쪽부터 밑줄이 차오릅니다. */
.nav__link:hover::after,
.nav__link.router-link-active::after {
  transform: scaleX(1);
  transform-origin: left;
}

/* 메뉴 앞의 작은 번호 */
.nav__code {
  font: 400 0.6875rem var(--font-mono);
  color: var(--muted);
}

/* 오른쪽 단추 묶음 */
.bar__end {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

/* 메뉴 단추: 넓은 화면에서는 숨김 */
.burger {
  display: none;
  width: 2.75rem;
  height: 2.75rem;
  place-items: center;
  background: none;
  border: 0;
  color: var(--ink);
}

/* 좁은 화면: 주 메뉴를 숨기고 메뉴 단추를 보입니다.
   메뉴가 여섯 개라 1200px보다 좁으면 한 줄에 들어가지 않고 글자가 접히므로, 그 아래에서는 접이식 메뉴를 씁니다. */
@media (width < 1200px) {
  .nav {
    display: none;
  }

  .burger {
    display: inline-grid;
  }
}

/* 전체 화면 메뉴 */
.menu {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 100%;
  padding: var(--margin);
  background: var(--paper);
  color: var(--ink);
}

/* 닫기 단추(오른쪽 위) */
.menu__close {
  position: absolute;
  top: 1rem;
  right: 1rem;
  display: grid;
  place-items: center;
  width: 3rem;
  height: 3rem;
  background: none;
  border: 1px solid var(--line-strong);
  color: var(--ink);
}

/* 목록 기본 모양 지우기 */
.menu__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

/* 가림막: 항목 글자가 아래에서 올라오는 연출용 */
.menu__item {
  overflow: hidden;
}

/* 큰 메뉴 글자 */
.menu__link {
  display: block;
  padding: 0.375rem 0;
  font: 800 clamp(2rem, 10vw, 3.5rem) / 1.1 var(--font-sans);
  text-decoration: none;
}

/* 움직이는 글자(transform을 받으려면 inline-block) */
.menu__link-inner {
  display: inline-block;
}

/* 아주 좁은 화면: 단추가 많아 로고 글자를 숨깁니다(링크 이름은 aria-label에 있음). */
@media (width <= 480px) {
  .logo__text {
    display: none;
  }
}
</style>
