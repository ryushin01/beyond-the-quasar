<script setup lang="ts">
// 홈의 위성 분류 카드 덱입니다. 분류마다 카드 한 장이 있고, 스크롤하면 한 벌로 쌓여 있던 카드가 좌우로 펼쳐집니다.
// 카드를 누르면 그 분류로 거른 카탈로그로 이동합니다.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import { CATEGORIES, countBy, type Category, type Mission, type Satellite } from '@/entities/satellite'
import { ROUTES } from '@/shared/config'
import { gsap, useGsapContext } from '@/shared/motion'

const { satellites } = defineProps<{ satellites: Satellite[] }>()

const { t } = useI18n()
const root = useTemplateRef<HTMLElement>('root')

// 분류마다 카드 위쪽에 적을 대표 임무 코드. Record<Category, …>라 분류가 늘면 여기도 채우라고 타입 오류가 납니다.
const LEAD_MISSION: Record<Category, Mission> = {
  military: 'milsatcom',
  navigation: 'pnt',
  'earth-observation': 'imaging',
  weather: 'weather',
  communications: 'satcom',
  science: 'science',
  crewed: 'crewed',
}

// 분류별 위성 수
const counts = computed(() => countBy(satellites, (item) => item.category))
// 스크롤 연출. 화면을 붙잡는(pin) 구역이라 만든 뒤 ScrollTrigger 위치를 다시 계산합니다(refresh).
useGsapContext(
  root,
  () => {
    // 넓은 화면(1000px 이상)에서만 펼치는 연출을 합니다. 좁은 화면은 가로 스크롤 목록입니다(CSS).
    gsap.matchMedia().add('(min-width: 1000px)', () => {
      // 선택자에 맞는 요소들을 배열로 얻습니다.
      const plates = gsap.utils.toArray<HTMLElement>('.deck__plate')
      const row = root.value?.querySelector<HTMLElement>('.deck__row')
      if (!row) return
      // 카드 줄의 가로 가운데(화면 좌표)
      const center = row.getBoundingClientRect().left + row.clientWidth / 2
      const timeline = gsap.timeline({
        scrollTrigger: { trigger: root.value, start: 'top top', end: '+=180%', pin: true, scrub: 0.5 },
      })
      // 카드마다: 가운데에 살짝 어긋나게 쌓인 상태(from)에서 제자리(to)로 옮깁니다. 카드 돌리듯 한 장씩 펼쳐집니다.
      plates.forEach((plate, index) => {
        const box = plate.getBoundingClientRect()
        // 이 카드를 가운데로 보내려면 가로로 얼마나 옮겨야 하는지
        const offset = center - (box.left + box.width / 2)
        timeline.fromTo(
          plate,
          // (index − 3): 일곱 장의 가운데(네 번째)를 기준으로 조금씩 밀고 기울입니다. zIndex는 앞 카드가 위에 오게 합니다.
          { x: offset + (index - 3) * 4, y: (index - 3) * -4, rotate: (index - 3) * 3.5, zIndex: 10 - index },
          { x: 0, y: 0, rotate: 0, duration: 1, ease: 'power3.inOut' },
          // 마지막 카드부터 먼저 출발합니다(0.12초 간격).
          0.12 * (plates.length - 1 - index),
        )
      })
    })
  },
  { refresh: true },
)
</script>

<template>
  <section ref="root" class="deck" aria-labelledby="deck-title">
    <header class="deck__head">
      <div>
        <p class="deck__eyebrow">{{ t('home.plateEyebrow') }}</p>
        <h2 id="deck-title" class="deck__title">{{ t('home.plateTitle') }}</h2>
      </div>
      <p class="deck__hint">{{ t('home.plateHint') }}</p>
    </header>
    <ul class="deck__row">
      <li v-for="(category, index) in CATEGORIES" :key="category" class="deck__plate">
        <!-- RouterLink: 새로 고침 없이 화면을 바꾸는 링크. query로 ?category=…를 붙여 그 분류가 걸러진 카탈로그를 엽니다.
             홀수 번째 카드는 밝은 색, 군사 카드는 빗금무늬입니다. -->
        <RouterLink
          :to="{ path: ROUTES.catalog, query: { category } }"
          class="deck__card"
          :class="{ 'deck__card--light': index % 2 === 1, 'deck__card--mil': category === 'military' }"
        >
          <span class="deck__top">
            <span>{{ String(index + 1).padStart(2, '0') }}</span>
            <span>{{ t(`missionCodes.${LEAD_MISSION[category]}`) }}</span>
          </span>
          <!-- 큰 분류 코드는 장식이라 낭독기에서 숨기고, 아래의 분류 이름이 링크 이름이 됩니다. -->
          <span class="deck__code" aria-hidden="true">{{ t(`categoryCodes.${category}`) }}</span>
          <span class="deck__bottom">
            <span class="deck__name">{{ t(`categories.${category}`) }}</span>
            <span class="deck__count">{{ t('home.plateCount', { n: counts.get(category) ?? 0 }) }}</span>
          </span>
        </RouterLink>
      </li>
    </ul>
  </section>
</template>

<style scoped>
/* 구역: 파란 바탕, 화면 높이를 채움. 앞 구역(선언문)의 파란 점이 커진 색과 같아 자연스럽게 이어집니다. */
.deck {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2rem;
  min-height: 100svh;
  padding: 5rem var(--margin);
  overflow: hidden;
  background: #1a3fe0;
  color: #fff;
}

/* 제목 줄: 제목은 왼쪽, 안내는 오른쪽 */
.deck__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
}

/* 제목 위의 작은 글자 */
.deck__eyebrow {
  margin: 0 0 0.5rem;
  font: 500 0.8125rem var(--font-mono);
}

/* 구역 제목 */
.deck__title {
  margin: 0;
  font-size: clamp(2rem, 5vw, 4.75rem);
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.02em;
}

/* 안내 문구 */
.deck__hint {
  margin: 0;
  font-size: 0.9375rem;
}

/* 카드 줄 */
.deck__row {
  display: flex;
  gap: 0.75rem;
  margin: 0;
  padding: 0.75rem 0;
  list-style: none;
}

/* 카드 자리: 모두 같은 폭 */
.deck__plate {
  flex: 1 0 0;
  min-width: 0;
}

/* 카드: 5:8 비율의 둥근 모서리 카드. 색은 CSS 변수로 두어 밝은 카드가 변수만 바꾸면 되게 합니다.
   container-type: 카드 폭을 기준(cqi)으로 안쪽 글자 크기를 정합니다. */
.deck__card {
  --card-bg: #000;
  --card-ink: #fff;

  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 1rem;
  aspect-ratio: 5 / 8;
  container-type: inline-size;
  padding: 0.875rem;
  background: var(--card-bg);
  color: var(--card-ink);
  border-radius: 0.875rem;
  box-shadow: 0 1.25rem 2.5rem rgb(0 0 0 / 30%);
  text-decoration: none;
  transition: transform 0.55s var(--ease-out);
}

/* 호버·초점: 살짝 들리며 기울어집니다. */
.deck__card:hover,
.deck__card:focus-visible {
  transform: translateY(-1rem) rotate(-1.5deg);
}

/* 키보드 초점 테두리(파란 바탕 위라 흰색) */
.deck__card:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 3px;
}

/* 밝은 카드: 색 변수만 뒤집습니다. */
.deck__card--light {
  --card-bg: #fff;
  --card-ink: #000;
}

/* 군사 카드: 135° 빗금무늬(14px 투명 + 2px 주황 줄을 반복) */
.deck__card--mil {
  background-image: repeating-linear-gradient(135deg, transparent 0 14px, rgb(255 178 36 / 22%) 14px 16px);
}

/* 카드 윗줄: 번호와 임무 코드 */
.deck__top {
  display: flex;
  justify-content: space-between;
  font: 500 0.6875rem var(--font-mono);
}

/* 큰 분류 코드: 카드 폭의 30%(30cqi) 크기 */
.deck__code {
  font: 800 30cqi / 0.9 var(--font-display);
  white-space: nowrap;
  font-stretch: 112%;
  letter-spacing: -0.03em;
  transition: font-stretch 0.5s var(--ease-out);
}

/* 호버하면 글자 폭이 좁아집니다(가변 글꼴의 font-stretch). */
.deck__card:hover .deck__code {
  font-stretch: 62%;
}

/* 카드 아랫줄: 이름과 개수 */
.deck__bottom {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

/* 분류 이름 */
.deck__name {
  font-weight: 700;
  font-size: 1rem;
  line-height: 1.25;
}

/* 위성 수 */
.deck__count {
  font: 500 0.75rem var(--font-mono);
}

/* 좁은 화면: 카드 줄을 가로 스크롤로 바꾸고, 카드가 하나씩 걸리게(scroll-snap) 합니다. */
@media (width <= 999px) {
  .deck {
    padding-right: 0;
  }

  .deck__row {
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    padding-right: var(--margin);
  }

  .deck__plate {
    flex: 0 0 min(62vw, 15rem);
    scroll-snap-align: start;
  }
}
</style>
