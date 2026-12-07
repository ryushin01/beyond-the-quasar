<script setup lang="ts">
// "오늘 밤 하늘" 캔버스 위에 겹치는 글자들입니다: 제목, 설명 패널, 관측지·시계, 다음 천문 현상.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { useObserver } from '@/entities/observer'
import { daysUntil, type SkyEvent } from '@/entities/sky'
import { ROUTES } from '@/shared/config'
import { formatLatitude, formatLongitude, formatUtc } from '@/shared/lib'

// now: 지금 시각, visibleNames: 보이는 별자리 이름들, nextEvent: 다음 천문 현상(없을 수 있음)
const { now, visibleNames, nextEvent } = defineProps<{ now: Date; visibleNames: string[]; nextEvent?: SkyEvent }>()

const { t } = useI18n()
const observer = useObserver()
// 설명 패널이 펼쳐져 있는지
const panelOpen = ref(false)

// 관측지 좌표 글자
const coordinates = computed(() => `${formatLatitude(observer.site.latitude)} · ${formatLongitude(observer.site.longitude)}`)
// 다음 현상까지 남은 날수
const nextEventDays = computed(() => (nextEvent ? daysUntil(nextEvent.date, now) : 0))
</script>

<template>
  <div class="sky__ui">
    <header class="sky__head">
      <p class="sky__eyebrow">{{ t('sky.eyebrow') }}</p>
      <h2 id="sky-title" class="sky__title">{{ t('sky.title') }}</h2>
      <p class="sky__hint">{{ t('sky.hint') }}</p>
    </header>

    <!-- 설명 패널: 단추로 펼치고 접습니다. aria-expanded는 펼쳐졌는지, aria-controls는 어느 요소를 여닫는지 알립니다. -->
    <div class="sky__explain">
      <button type="button" class="sky__chip" :aria-expanded="panelOpen" aria-controls="sky-panel" @click="panelOpen = !panelOpen">
        {{ t('sky.explain') }}
      </button>
      <div v-show="panelOpen" id="sky-panel" class="sky__panel">
        <p>{{ t('sky.panelBody') }}</p>
        <p class="sky__panel-count">{{ t('sky.panelCount', { count: visibleNames.length }) }}</p>
        <ul class="sky__names">
          <li v-for="name in visibleNames" :key="name">{{ name }}</li>
        </ul>
      </div>
    </div>

    <!-- 관측지 이름, 시계, 날짜, 좌표 -->
    <div class="sky__readout">
      <p class="sky__label">{{ t(`sites.${observer.siteId}`) }}</p>
      <p class="sky__clock">{{ formatUtc(now) }}</p>
      <p class="sky__label">{{ now.toISOString().slice(0, 10) }} UTC</p>
      <p class="sky__label">{{ coordinates }}</p>
    </div>

    <!-- 다음 천문 현상: 이벤트 화면으로 가는 링크 -->
    <div class="sky__end">
      <RouterLink v-if="nextEvent" :to="ROUTES.event" class="sky__event">
        <span class="sky__label">{{ t('sky.nextEvent') }}</span>
        <span class="sky__event-name">{{ t(`event.names.${nextEvent.id}`) }}</span>
        <span class="sky__label">{{ nextEvent.date.toISOString().slice(0, 10) }} · D-{{ nextEventDays }}</span>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
/* 오버레이: 캔버스 위를 덮는 2칸 × 3줄 격자. 위는 고정 머리글, 아래는 홈 진행 표시만큼 비웁니다.
   글자 사이의 빈 곳에서도 하늘을 끌 수 있도록 오버레이 자체는 마우스 조작을 통과시킵니다(pointer-events: none). */
.sky__ui {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: 1fr auto;
  grid-template-rows: auto 1fr auto;
  gap: 1rem;
  padding: calc(var(--chrome-height) + 1.5rem) var(--margin) 4.5rem;
  pointer-events: none;
}

/* 조작할 수 있는 요소(링크·단추·패널)만 마우스 조작을 받습니다. */
.sky__ui a,
.sky__ui button,
.sky__panel {
  pointer-events: auto;
}

/* 작은 회색 고정폭 글자 */
.sky__eyebrow,
.sky__label {
  margin: 0;
  color: #8a8a8a;
  font: 500 0.75rem/1.5 var(--font-mono);
  text-transform: uppercase;
}

/* 구역 제목 */
.sky__title {
  margin: 0.125rem 0;
  font: 700 clamp(1.25rem, 2vw, 1.75rem) / 1.2 var(--font-display);
}

/* 조작 안내 */
.sky__hint {
  margin: 0;
  color: #8a8a8a;
  font-size: 0.9375rem;
}

/* 설명 단추와 패널(오른쪽 위) */
.sky__explain {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.75rem;
}

/* 설명 단추(누르는 높이 44px) */
.sky__chip {
  min-height: 2.75rem;
  padding: 0 1rem;
  background: #fff;
  border: 0;
  color: #000;
  font: 700 0.8125rem var(--font-mono);
  cursor: pointer;
}

/* 호버 */
.sky__chip:hover {
  background: var(--signal-text);
  color: var(--on-signal);
}

/* 설명 패널: 화면 높이의 46%를 넘으면 안에서 스크롤 */
.sky__panel {
  width: min(22rem, calc(100vw - 2 * var(--margin)));
  max-height: 46svh;
  padding: 1.25rem;
  overflow-y: auto;
  background: #000;
  border: 1px solid #fff;
  font-size: 0.9375rem;
}

/* 문단 간격 */
.sky__panel p {
  margin: 0 0 0.75rem;
}

/* 보이는 별자리 수 */
.sky__panel-count {
  font: 500 0.8125rem var(--font-mono);
  color: #8a8a8a;
}

/* 별자리 이름 목록 */
.sky__names {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font: 500 0.8125rem var(--font-mono);
}

/* 관측지·시계(왼쪽 아래) */
.sky__readout {
  grid-row: 3;
  align-self: end;
}

/* 문단 기본 여백 지우기 */
.sky__readout p {
  margin: 0;
}

/* 시계(같은 폭 숫자) */
.sky__clock {
  font: 500 clamp(1.5rem, 2.4vw, 2rem) / 1.25 var(--font-mono);
  font-variant-numeric: tabular-nums;
}

/* 다음 현상(오른쪽 아래). 오른쪽은 떠 있는 문서 단추 자리만큼 비웁니다. */
.sky__end {
  grid-row: 3;
  grid-column: 2;
  align-self: end;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.75rem;
  margin-right: 4.5rem;
  text-align: right;
}

/* 다음 현상 링크 */
.sky__event {
  display: flex;
  flex-direction: column;
  min-height: 2.75rem;
  color: #fff;
  text-decoration: none;
}

/* 현상 이름 */
.sky__event-name {
  font: 500 clamp(1.25rem, 2vw, 1.75rem) / 1.25 var(--font-mono);
  transition: color 0.25s ease;
}

/* 호버하면 신호색 */
.sky__event:hover .sky__event-name {
  color: var(--signal-text);
}

/* 좁은 화면: 한 칸으로 쌓고 모두 왼쪽 정렬 */
@media (width <= 719px) {
  .sky__ui {
    grid-template-columns: 1fr;
    grid-template-rows: auto auto 1fr auto auto;
  }

  .sky__explain {
    align-items: flex-start;
  }

  .sky__panel {
    max-height: 34svh;
  }

  .sky__readout {
    grid-row: 4;
  }

  .sky__end {
    grid-row: 5;
    grid-column: 1;
    align-items: flex-start;
    text-align: left;
  }
}
</style>
