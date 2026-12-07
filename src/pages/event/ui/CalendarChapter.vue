<script setup lang="ts">
// 이벤트 화면의 "일정" 장입니다. 다가오는 천문 현상(보름달·절기·월식·일식)을 타일로 보여 주고, 그 시각의 하늘을 관측 화면에서 볼 수 있게 연결합니다.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { daysUntil, isEclipseId, upcomingSkyEvents } from '@/entities/sky'
import { ROUTES } from '@/shared/config'
import { formatUtc } from '@/shared/lib'

import { sectionId } from '../lib/chapters'

const { t } = useI18n()
// 화면을 연 시각을 기준으로 한 번만 계산합니다(천문 현상은 며칠 단위라 실시간으로 갱신할 필요가 없음).
const now = new Date()
const events = upcomingSkyEvents(now)

// 타일에 보일 값. 언어가 바뀌면 "오늘" 문구가 달라지므로 computed로 둡니다.
const tiles = computed(() =>
  events.map((event) => {
    const days = daysUntil(event.date, now)
    return { ...event, count: days === 0 ? t('event.calendar.today') : `D-${days}`, when: formatUtc(event.date, true) }
  }),
)
</script>

<template>
  <section :id="sectionId('calendar')" class="chapter chapter--calendar" tabindex="-1" aria-labelledby="event-calendar-title">
    <div class="calendar">
      <!-- data-reveal: 화면에 들어올 때 아래에서 떠오르게 할 요소 표시(EventPage가 찾아 연출을 붙임) -->
      <p class="eyebrow" data-reveal>{{ t('event.calendar.eyebrow') }}</p>
      <h2 id="event-calendar-title" class="headline" data-reveal>
        <span>{{ t('event.calendar.titleA') }}</span>
        <span>{{ t('event.calendar.titleB') }}</span>
      </h2>
      <ul class="tiles">
        <li v-for="tile in tiles" :key="tile.id" class="tile" data-reveal>
          <p class="tile__kind">{{ t(`event.names.${tile.id}`) }} · {{ t(`event.kinds.${tile.kind}`) }}</p>
          <p class="tile__count">{{ tile.count }}</p>
          <p class="tile__date">
            <time :datetime="tile.date.toISOString()">{{ tile.when }}</time>
          </p>
          <!-- 관측 화면으로: ?at=그 시각. 일식·월식이면 ?event=종류도 붙여 접안렌즈 패널이 열리게 합니다.
               링크 글자가 모두 "하늘 보기"로 같으므로, 낭독기용으로 현상 이름을 앞에 붙여 구분합니다. -->
          <RouterLink
            :to="{ path: ROUTES.observatory, query: { at: tile.date.toISOString(), ...(isEclipseId(tile.id) ? { event: tile.id } : {}) } }"
            class="tile__link"
          >
            <span class="sr-only">{{ t(`event.names.${tile.id}`) }}, </span>{{ t('event.calendar.viewSky') }}
          </RouterLink>
        </li>
      </ul>
      <p class="calendar__note" data-reveal>{{ t('event.calendar.note') }}</p>
    </div>
  </section>
</template>

<style scoped>
/* 내용 폭을 제한하고 가운데에 */
.calendar {
  width: 100%;
  max-width: 76rem;
  margin-inline: auto;
}

/* 제목 두 줄을 줄마다 따로 */
.headline span {
  display: block;
}

/* 큰 제목 */
.headline {
  margin: 0 0 2.5rem;
  color: #eef2ff;
  font: 700 clamp(2.25rem, 6vw, 5rem) / 1.04 var(--font-display);
  font-stretch: 112%;
}

/* 둘째 줄은 오른쪽으로 들여 씁니다. */
.headline span:last-child {
  margin-left: clamp(2rem, 10vw, 9rem);
}

/* 타일 격자: 4칸 */
.tiles {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* 타일 하나. 깎인 모서리의 테두리와 바탕은 아래 두 장식 층이 그립니다. */
.tile {
  position: relative;
  isolation: isolate;
  padding: 1.5rem 1.25rem;
}

/* 두 층이 함께 쓰는 깎인 모양(왼쪽 위·오른쪽 아래 모서리) */
.tile::before,
.tile::after {
  content: '';
  position: absolute;
  z-index: -1;
  clip-path: polygon(var(--cut) 0, 100% 0, 100% calc(100% - var(--cut)), calc(100% - var(--cut)) 100%, 0 100%, 0 var(--cut));
}

/* 바깥 층: 테두리 색 */
.tile::before {
  inset: 0;
  background: var(--hud-line);
}

/* 안쪽 층(1px 안으로): 바탕. 두 층의 차이가 1px 테두리로 보입니다. */
.tile::after {
  inset: 1px;
  background: rgb(4 10 34 / 88%);
}

/* 문단 기본 여백 지우기 */
.tile p {
  margin: 0;
}

/* 현상 이름과 종류(두 줄 높이를 확보해 타일 높이를 맞춤) */
.tile__kind {
  min-height: 2.5rem;
  color: var(--hud-text);
  font: 500 0.8125rem/1.5 var(--font-mono);
}

/* 남은 날수(D-12). 위 규칙(.tile p)보다 우선하도록 !important를 씁니다. */
.tile__count {
  margin-block: 0.75rem !important;
  color: #fff;
  font: 700 clamp(2.25rem, 4.2vw, 3.75rem) / 1 var(--font-display);
  font-variant-numeric: tabular-nums;
}

/* "하늘 보기" 링크(누르는 높이 44px) */
.tile__link {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  margin-top: 0.5rem;
  color: #fff;
  font: 600 0.8125rem var(--font-mono);
  text-underline-offset: 0.25em;
}

/* 호버하면 신호색 */
.tile__link:hover {
  color: var(--signal-text);
}

/* 일시 */
.tile__date {
  color: var(--hud-dim);
  font: 400 0.8125rem var(--font-mono);
}

/* 아래 설명 */
.calendar__note {
  max-width: 44rem;
  margin: 1.5rem 0 0;
  color: var(--hud-body);
  font-size: 0.9375rem;
}

/* 중간 화면: 2칸 */
@media (width <= 1000px) {
  .tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* 좁은 화면: 1칸 */
@media (width <= 480px) {
  .tiles {
    grid-template-columns: minmax(0, 1fr);
  }

  .tile {
    padding: 1rem 1.25rem;
  }

  .tile__kind {
    min-height: 0;
  }
}
</style>
