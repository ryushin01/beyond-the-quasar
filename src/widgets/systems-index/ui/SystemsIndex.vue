<script setup lang="ts">
// 홈의 화면 목차입니다. 관제·카탈로그·관측·지구 네 화면으로 가는 큰 링크 줄입니다.
import { symSharpArrowOutward } from '@quasar/extras/material-symbols-sharp'
import { useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import { ROUTES } from '@/shared/config'
import { EASE, gsap, useGsapContext } from '@/shared/motion'

const { t } = useI18n()
const root = useTemplateRef<HTMLElement>('root')

// 목차 항목. title·desc는 번역 키, code는 장식용 약어입니다.
const systems = [
  { to: ROUTES.control, title: 'home.systemControl', desc: 'home.systemControlDesc', code: 'C2' },
  { to: ROUTES.catalog, title: 'home.systemCatalog', desc: 'home.systemCatalogDesc', code: 'DB' },
  { to: ROUTES.observatory, title: 'home.systemObservatory', desc: 'home.systemObservatoryDesc', code: 'OBS' },
  { to: ROUTES.earth, title: 'home.systemEarth', desc: 'home.systemEarthDesc', code: 'EO' },
  { to: ROUTES.galaxy, title: 'home.systemGalaxy', desc: 'home.systemGalaxyDesc', code: 'GLX' },
]

// 구역이 화면의 75% 지점에 들어오면 줄이 아래에서 차례로 올라옵니다.
useGsapContext(root, () => {
  gsap.from('.systems__row', {
    yPercent: 30,
    autoAlpha: 0,
    duration: 1,
    ease: EASE.out,
    stagger: 0.12,
    scrollTrigger: { trigger: root.value, start: 'top 75%' },
  })
})
</script>

<template>
  <section ref="root" class="systems scope-invert" aria-labelledby="systems-title">
    <h2 id="systems-title" class="systems__eyebrow">{{ t('home.systemsEyebrow') }}</h2>
    <ul class="systems__list">
      <li v-for="system in systems" :key="system.to" class="systems__row">
        <RouterLink :to="system.to" class="systems__link">
          <span class="systems__code" aria-hidden="true">{{ system.code }}</span>
          <span class="systems__title">{{ t(system.title) }}</span>
          <span class="systems__desc">{{ t(system.desc) }}</span>
          <q-icon :name="symSharpArrowOutward" class="systems__arrow" aria-hidden="true" />
        </RouterLink>
      </li>
    </ul>
  </section>
</template>

<style scoped>
/* 구역 여백과 색(scope-invert 클래스가 색 변수를 뒤집어 줌) */
.systems {
  padding: clamp(4rem, 10vw, 9rem) var(--margin);
  background: var(--paper);
  color: var(--ink);
}

/* 구역 제목(작은 고정폭 글자) */
.systems__eyebrow {
  margin: 0 0 2rem;
  font: 500 0.8125rem var(--font-mono);
  color: var(--muted);
}

/* 목록: 맨 아래 선 */
.systems__list {
  margin: 0;
  padding: 0;
  list-style: none;
  border-bottom: 1px solid var(--line-strong);
}

/* 줄마다 위쪽 선 */
.systems__row {
  border-top: 1px solid var(--line-strong);
}

/* 링크 한 줄: 약어 | 제목 | 설명 | 화살표 네 칸.
   isolation: isolate → 아래 ::before(z-index: -1)가 이 링크 뒤로만 가고 구역 바탕 뒤로 빠지지 않게 합니다. */
.systems__link {
  position: relative;
  display: grid;
  grid-template-columns: 4rem minmax(0, 1.3fr) minmax(0, 1fr) 3.5rem;
  align-items: center;
  gap: var(--gutter);
  padding: clamp(1.25rem, 3vw, 2.75rem) 0;
  isolation: isolate;
  color: var(--ink);
  text-decoration: none;
  transition:
    color 0.3s ease,
    padding 0.6s var(--ease-out);
}

/* 호버하면 아래에서 차오르는 판(평소에는 높이 0) */
.systems__link::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--ink);
  transform: scaleY(0);
  transform-origin: bottom;
  transition: transform 0.55s var(--ease-out);
}

/* 호버·초점: 글자색이 뒤집히고 양옆으로 살짝 들여 씁니다. */
.systems__link:hover,
.systems__link:focus-visible {
  padding-inline: 1.5rem;
  color: var(--paper);
}

/* 판이 끝까지 차오릅니다. */
.systems__link:hover::before,
.systems__link:focus-visible::before {
  transform: scaleY(1);
}

/* 약어 */
.systems__code {
  font: 500 0.8125rem var(--font-mono);
}

/* 큰 제목 */
.systems__title {
  font-size: clamp(1.875rem, 5vw, 5rem);
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.02em;
}

/* 설명 */
.systems__desc {
  font-size: clamp(0.9375rem, 1.2vw, 1.125rem);
  line-height: 1.45;
}

/* 화살표(오른쪽 끝) */
.systems__arrow {
  justify-self: end;
  font-size: clamp(1.75rem, 3vw, 3rem);
  transition: transform 0.55s var(--ease-out);
}

/* 호버하면 화살표가 살짝 움직이며 돕니다. */
.systems__link:hover .systems__arrow {
  transform: translate(0.25rem, -0.25rem) rotate(45deg);
}

/* 좁은 화면: 두 칸으로 줄여 약어를 맨 위에, 화살표를 설명 옆에 둡니다. */
@media (width <= 760px) {
  .systems__link {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .systems__code {
    grid-column: 1 / -1;
  }

  .systems__desc {
    grid-column: 1;
  }

  .systems__arrow {
    grid-column: 2;
    grid-row: 2;
  }
}
</style>
