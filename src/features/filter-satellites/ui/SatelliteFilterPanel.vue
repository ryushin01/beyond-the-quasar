<script setup lang="ts">
// 위성 필터 패널입니다. 같은 기능을 두 가지 모양으로 그립니다.
// - chips(기본): 관제 화면용. 칩 단추를 늘어놓습니다.
// - tiles: 카탈로그 화면용. 임무는 선 도식 타일로, 분류·궤도·운영 주체는 탭 단추로 보여 줍니다.
import { symSharpClose, symSharpSearch } from '@quasar/extras/material-symbols-sharp'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { CATEGORIES, countBy, MISSIONS, ORBITS, SatelliteGlyph, useWatchlist, type Satellite } from '@/entities/satellite'
import { ToggleChip } from '@/shared/ui'

import { useSatelliteFilter } from '../model/filter'

// satellites: 개수를 셀 전체 위성 목록, dense: 좁은 곳용 촘촘한 모양(임무·운영 주체 생략), variant: 모양
const { satellites, dense, variant } = defineProps<{ satellites: Satellite[]; dense?: boolean; variant?: 'chips' | 'tiles' }>()

const { t, te } = useI18n()
const store = useSatelliteFilter()
const watchlist = useWatchlist()

// 칩 옆에 보일 개수들. 위성 목록이 바뀔 때만 다시 셉니다.
const categoryCounts = computed(() => countBy(satellites, (item) => item.category))
const missionCounts = computed(() => countBy(satellites, (item) => item.mission))
const orbitCounts = computed(() => countBy(satellites, (item) => item.orbit))
const ownerCounts = computed(() => countBy(satellites, (item) => item.owner))
// 운영 주체는 위성이 많은 순서로 늘어놓습니다. entries()는 [코드, 개수] 쌍입니다.
const owners = computed(() => [...ownerCounts.value.entries()].sort((a, b) => b[1] - a[1]).map(([code]) => code))
// 운영 주체 이름: 번역이 있으면 번역, 없으면 코드 그대로
const ownerLabel = (code: string): string => (te(`owners.${code}`) ? t(`owners.${code}`) : code)
</script>

<template>
  <!-- ① 카탈로그(타일) 모양 -->
  <div v-if="variant === 'tiles'" class="tiles">
    <p class="tiles__title">{{ t('filter.panelTitle') }}</p>
    <!-- 검색어. debounce: 타자를 멈추고 120ms 뒤에 반영해, 글자마다 목록을 다시 거르지 않게 합니다. -->
    <q-input
      v-model="store.filter.query"
      dense
      borderless
      square
      clearable
      dark
      class="tiles__search"
      :clear-icon="symSharpClose"
      debounce="120"
      :label="t('filter.search')"
    >
      <template #prepend><q-icon :name="symSharpSearch" /></template>
    </q-input>

    <!-- fieldset + legend: 단추 묶음에 이름을 붙이는 HTML 기본 요소입니다(화면 낭독기가 묶음 이름을 읽음). -->
    <fieldset class="tiles__group">
      <legend class="tiles__legend">{{ t('filter.category') }}</legend>
      <div class="tiles__tabs">
        <!-- aria-pressed: 켜고 끄는 단추의 상태. CSS도 이 속성으로 눌린 모양을 그립니다. -->
        <button
          v-for="category in CATEGORIES"
          :key="category"
          type="button"
          class="tiles__tab"
          :class="{ 'tiles__tab--alert': category === 'military' }"
          :aria-pressed="store.filter.categories.includes(category)"
          @click="store.toggleCategory(category)"
        >
          <span>{{ t(`categories.${category}`) }}</span> <span class="tiles__count">{{ categoryCounts.get(category) ?? 0 }}</span>
        </button>
      </div>
    </fieldset>

    <!-- 임무: 선 도식 타일 -->
    <fieldset class="tiles__group">
      <legend class="tiles__legend">{{ t('filter.mission') }}</legend>
      <div class="tiles__grid">
        <button
          v-for="mission in MISSIONS"
          :key="mission"
          type="button"
          class="tiles__tile"
          :aria-pressed="store.filter.missions.includes(mission)"
          @click="store.toggleMission(mission)"
        >
          <SatelliteGlyph class="tiles__glyph" :mission="mission" />
          <span class="tiles__label">{{ t(`missions.${mission}`) }}</span>
          <span class="tiles__count">{{ missionCounts.get(mission) ?? 0 }}</span>
        </button>
      </div>
    </fieldset>

    <!-- 궤도 -->
    <fieldset class="tiles__group">
      <legend class="tiles__legend">{{ t('filter.orbit') }}</legend>
      <div class="tiles__tabs">
        <button
          v-for="orbit in ORBITS"
          :key="orbit"
          type="button"
          class="tiles__tab"
          :aria-pressed="store.filter.orbits.includes(orbit)"
          @click="store.toggleOrbit(orbit)"
        >
          <span>{{ orbit }} {{ t(`orbits.${orbit}`) }}</span> <span class="tiles__count">{{ orbitCounts.get(orbit) ?? 0 }}</span>
        </button>
      </div>
    </fieldset>

    <!-- 운영 주체 -->
    <fieldset class="tiles__group">
      <legend class="tiles__legend">{{ t('filter.owner') }}</legend>
      <div class="tiles__tabs">
        <button
          v-for="owner in owners"
          :key="owner"
          type="button"
          class="tiles__tab"
          :aria-pressed="store.filter.owners.includes(owner)"
          @click="store.toggleOwner(owner)"
        >
          <span>{{ ownerLabel(owner) }}</span> <span class="tiles__count">{{ ownerCounts.get(owner) ?? 0 }}</span>
        </button>
      </div>
    </fieldset>

    <!-- 관심 위성만 / 겸용만 / 초기화(조건이 있을 때만 보임) -->
    <div class="tiles__tabs">
      <button
        type="button"
        class="tiles__tab"
        :aria-pressed="store.filter.watchedOnly"
        @click="store.filter.watchedOnly = !store.filter.watchedOnly"
      >
        <span>{{ t('filter.watched') }}</span> <span class="tiles__count">{{ watchlist.ids.length }}</span>
      </button>
      <button
        type="button"
        class="tiles__tab"
        :aria-pressed="store.filter.dualUseOnly"
        @click="store.filter.dualUseOnly = !store.filter.dualUseOnly"
      >
        <span>{{ t('filter.dualUse') }}</span>
      </button>
      <button v-if="store.isActive" type="button" class="tiles__reset" @click="store.reset()">{{ t('filter.reset') }}</button>
    </div>
  </div>
  <!-- ② 기본(칩) 모양 -->
  <div v-else class="filters" :class="{ 'filters--dense': dense }">
    <q-input
      v-model="store.filter.query"
      dense
      outlined
      square
      clearable
      :clear-icon="symSharpClose"
      debounce="120"
      :label="t('filter.search')"
      :hint="dense ? undefined : t('filter.searchHint')"
    >
      <template #prepend><q-icon :name="symSharpSearch" /></template>
    </q-input>

    <fieldset class="group">
      <legend class="label-mono">{{ t('filter.category') }}</legend>
      <div class="chips">
        <ToggleChip
          v-for="category in CATEGORIES"
          :key="category"
          :label="t(`categories.${category}`)"
          :count="categoryCounts.get(category) ?? 0"
          :pressed="store.filter.categories.includes(category)"
          :tone="category === 'military' ? 'alert' : 'default'"
          @toggle="store.toggleCategory(category)"
        />
      </div>
    </fieldset>

    <!-- 촘촘한 모양에서는 임무와 운영 주체를 생략합니다. <template v-if>는 요소를 만들지 않고 묶기만 합니다. -->
    <template v-if="!dense">
      <fieldset class="group">
        <legend class="label-mono">{{ t('filter.mission') }}</legend>
        <div class="chips">
          <ToggleChip
            v-for="mission in MISSIONS"
            :key="mission"
            :label="t(`missions.${mission}`)"
            :count="missionCounts.get(mission) ?? 0"
            :pressed="store.filter.missions.includes(mission)"
            @toggle="store.toggleMission(mission)"
          />
        </div>
      </fieldset>

      <fieldset class="group">
        <legend class="label-mono">{{ t('filter.owner') }}</legend>
        <div class="chips">
          <ToggleChip
            v-for="owner in owners"
            :key="owner"
            :label="ownerLabel(owner)"
            :count="ownerCounts.get(owner) ?? 0"
            :pressed="store.filter.owners.includes(owner)"
            @toggle="store.toggleOwner(owner)"
          />
        </div>
      </fieldset>
    </template>

    <fieldset class="group">
      <legend class="label-mono">{{ t('filter.orbit') }}</legend>
      <div class="chips">
        <ToggleChip
          v-for="orbit in ORBITS"
          :key="orbit"
          :label="dense ? orbit : `${orbit} ${t(`orbits.${orbit}`)}`"
          :count="orbitCounts.get(orbit) ?? 0"
          :pressed="store.filter.orbits.includes(orbit)"
          @toggle="store.toggleOrbit(orbit)"
        />
      </div>
    </fieldset>

    <div class="foot">
      <ToggleChip
        :label="t('filter.watched')"
        :count="watchlist.ids.length"
        :pressed="store.filter.watchedOnly"
        @toggle="store.filter.watchedOnly = !store.filter.watchedOnly"
      />
      <ToggleChip
        :label="t('filter.dualUse')"
        :pressed="store.filter.dualUseOnly"
        @toggle="store.filter.dualUseOnly = !store.filter.dualUseOnly"
      />
      <button v-if="store.isActive" type="button" class="reset" @click="store.reset()">{{ t('filter.reset') }}</button>
    </div>
  </div>
</template>

<style scoped>
/* ---------- ① 카탈로그(타일) 모양: 어두운 패널(참고: EnduroSat의 조건 선택 패널) ----------
   패널 전체: 세로로 쌓고 흰 글자 */
.tiles {
  display: flex;
  flex-direction: column;
  gap: 1.375rem;
  color: #fff;
  font-family: var(--catalog-sans, var(--font-sans));
}

/* 패널 제목(대문자) */
.tiles__title {
  margin: 0;
  font: 600 1.0625rem/1 var(--catalog-sans, var(--font-sans));
  letter-spacing: 0.02em;
  text-transform: uppercase;
}

/* 검색칸 바탕 */
.tiles__search {
  padding: 0 0.75rem;
  background: #15181d;
}

/* fieldset의 기본 테두리·여백을 지웁니다. min-width: 0은 안쪽 내용이 넘칠 때 줄어들 수 있게 합니다. */
.tiles__group {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

/* 묶음 이름(작은 회색 대문자) */
.tiles__legend {
  margin-bottom: 0.625rem;
  padding: 0;
  color: #68717d;
  font: 600 0.75rem/1 var(--catalog-sans, var(--font-sans));
  letter-spacing: -0.02em;
  text-transform: uppercase;
}

/* 탭 단추들을 가로로 늘어놓고 모자라면 줄바꿈 */
.tiles__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}

/* 탭 단추: 평소에는 회색 바탕 */
.tiles__tab {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 2rem;
  padding: 0 0.875rem;
  border: 1px solid transparent;
  background: #2b3037;
  color: #a7b2bf;
  font: 600 0.6875rem/1 var(--catalog-sans, var(--font-sans));
  letter-spacing: 0.07em;
  text-transform: uppercase;
  cursor: pointer;
  transition:
    background-color 0.25s ease,
    color 0.25s ease,
    border-color 0.25s ease;
}

/* 마우스를 올리면 조금 밝게 */
.tiles__tab:hover {
  background: #353b43;
  color: #fff;
}

/* 눌린 탭: 검은 바탕에 흰 글자 */
.tiles__tab[aria-pressed='true'] {
  border-color: #3a4048;
  background: #0b0c0e;
  color: #fff;
}

/* 군사 탭이 눌리면 주황 */
.tiles__tab--alert[aria-pressed='true'] {
  border-color: #fc6a18;
  color: #fc6a18;
}

/* 개수 숫자(흐리게) */
.tiles__count {
  color: #68717d;
  font-weight: 500;
}

/* 임무 타일 격자: 칸 폭 6.5rem 이상으로 자동 채움. gap 1px 사이로 바탕색이 비쳐 칸막이 선처럼 보입니다. */
.tiles__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 6.5rem), 1fr));
  gap: 1px;
  background: #22262c;
}

/* 임무 타일 하나: 정사각형(aspect-ratio: 1), 도식은 위·이름은 아래 */
.tiles__tile {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
  aspect-ratio: 1;
  padding: 0.75rem 0.5rem 0.875rem;
  border: 0;
  background: #15181d;
  color: #fff;
  font: 600 0.5625rem/1.2 var(--catalog-sans, var(--font-sans));
  letter-spacing: 0.07em;
  text-transform: uppercase;
  cursor: pointer;
  transition: background-color 0.3s ease;
}

/* 마우스를 올리면 바탕을 조금 밝게 */
.tiles__tile:hover {
  background: #1c2026;
}

/* 눌린 타일: 푸른 바탕 + 안쪽 파란 테두리(inset box-shadow는 크기를 바꾸지 않음) */
.tiles__tile[aria-pressed='true'] {
  background: #0e1d2e;
  box-shadow: inset 0 0 0 1px #00a1ff;
}

/* 타일 안의 선 도식 */
.tiles__glyph {
  flex: 1;
  width: 72%;
  min-height: 0;
  color: #2f7bff;
  filter: drop-shadow(0 0 5px rgb(0 161 255 / 35%));
  transition:
    color 0.3s ease,
    transform 0.6s cubic-bezier(0.16, 1, 0.3, 1);
}

/* 호버하거나 눌리면 도식이 밝아지고 조금 커집니다. */
.tiles__tile:hover .tiles__glyph,
.tiles__tile[aria-pressed='true'] .tiles__glyph {
  color: #00a1ff;
  transform: scale(1.08);
}

/* 임무 이름 */
.tiles__label {
  color: #a7b2bf;
  text-align: center;
}

/* 눌린 타일의 이름은 흰색 */
.tiles__tile[aria-pressed='true'] .tiles__label {
  color: #fff;
}

/* 초기화 단추(파란 글자만) */
.tiles__reset {
  min-height: 2rem;
  padding: 0 0.5rem;
  border: 0;
  background: none;
  color: #00a1ff;
  font: 600 0.6875rem/1 var(--catalog-sans, var(--font-sans));
  letter-spacing: 0.07em;
  text-transform: uppercase;
  cursor: pointer;
}

/* ---------- ② 기본(칩) 모양 ----------
   패널 전체: 세로로 쌓기 */
.filters {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

/* 촘촘한 모양은 간격을 줄입니다. */
.filters--dense {
  gap: 0.5rem;
}

/* 묶음 이름과 칩 사이 간격 */
.group legend {
  padding: 0;
  margin-bottom: 0.5rem;
}

/* 촘촘한 모양의 묶음 이름 간격 */
.filters--dense .group legend {
  margin-bottom: 0.25rem;
}

/* :deep() → scoped 스타일이 자식 컴포넌트(ToggleChip) 안쪽 요소까지 닿게 합니다. 촘촘한 모양에서는 칩을 작게. */
.filters--dense :deep(.chip) {
  min-height: 1.75rem;
  padding: 0.125rem 0.5rem;
  gap: 0.25rem;
  font-size: 0.75rem;
}

/* 칩들을 가로로 늘어놓고 줄바꿈 */
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

/* 촘촘한 모양의 칩 간격 */
.filters--dense .chips {
  gap: 0.25rem;
}

/* fieldset 기본 모양 지우기 */
.group {
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;
}

/* 맨 아래 줄: 관심·겸용 칩과 초기화 */
.foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
}

/* 초기화 단추(밑줄 글자) */
.reset {
  min-height: 2.25rem;
  background: none;
  border: 0;
  color: var(--ink);
  font: 500 0.8125rem var(--font-sans);
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
</style>
