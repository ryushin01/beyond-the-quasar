<script setup lang="ts">
import { symSharpClose, symSharpSearch } from '@quasar/extras/material-symbols-sharp'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { CATEGORIES, countBy, MISSIONS, ORBITS, SatelliteGlyph, useWatchlist, type Satellite } from '@/entities/satellite'
import { ToggleChip } from '@/shared/ui'

import { useSatelliteFilter } from '../model/filter'

/** `tiles`는 카탈로그 화면용 모양(임무를 선 도식 타일로, 분류·궤도를 탭 단추로)입니다. 기능과 이름은 같습니다. */
const props = defineProps<{ satellites: Satellite[]; dense?: boolean; variant?: 'chips' | 'tiles' }>()

const { t, te } = useI18n()
const store = useSatelliteFilter()
const watchlist = useWatchlist()

const categoryCounts = computed(() => countBy(props.satellites, (item) => item.category))
const missionCounts = computed(() => countBy(props.satellites, (item) => item.mission))
const orbitCounts = computed(() => countBy(props.satellites, (item) => item.orbit))
const ownerCounts = computed(() => countBy(props.satellites, (item) => item.owner))
const owners = computed(() => [...ownerCounts.value.entries()].sort((a, b) => b[1] - a[1]).map(([code]) => code))
const ownerLabel = (code: string): string => (te(`owners.${code}`) ? t(`owners.${code}`) : code)
</script>

<template>
  <div v-if="variant === 'tiles'" class="tiles">
    <p class="tiles__title">{{ t('filter.panelTitle') }}</p>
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

    <fieldset class="tiles__group">
      <legend class="tiles__legend">{{ t('filter.category') }}</legend>
      <div class="tiles__tabs">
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
/* ---------- 카탈로그(타일) 모양: EnduroSat 'Select your application' 패널 ---------- */
.tiles {
  display: flex;
  flex-direction: column;
  gap: 1.375rem;
  color: #fff;
  font-family: var(--catalog-sans, var(--font-sans));
}

.tiles__title {
  margin: 0;
  font: 600 1.0625rem/1 var(--catalog-sans, var(--font-sans));
  letter-spacing: 0.02em;
  text-transform: uppercase;
}

.tiles__search {
  padding: 0 0.75rem;
  background: #15181d;
}

.tiles__group {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.tiles__legend {
  margin-bottom: 0.625rem;
  padding: 0;
  color: #68717d;
  font: 600 0.75rem/1 var(--catalog-sans, var(--font-sans));
  letter-spacing: -0.02em;
  text-transform: uppercase;
}

.tiles__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}

/* 눌린 탭은 검은 바탕·흰 글자, 나머지는 회색 바탕(참고 사이트의 REMOTE SENSING / CONNECTIVITY 탭) */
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

.tiles__tab:hover {
  background: #353b43;
  color: #fff;
}

.tiles__tab[aria-pressed='true'] {
  border-color: #3a4048;
  background: #0b0c0e;
  color: #fff;
}

.tiles__tab--alert[aria-pressed='true'] {
  border-color: #fc6a18;
  color: #fc6a18;
}

.tiles__count {
  color: #68717d;
  font-weight: 500;
}

.tiles__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 6.5rem), 1fr));
  gap: 1px;
  background: #22262c;
}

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

.tiles__tile:hover {
  background: #1c2026;
}

.tiles__tile[aria-pressed='true'] {
  background: #0e1d2e;
  box-shadow: inset 0 0 0 1px #00a1ff;
}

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

.tiles__tile:hover .tiles__glyph,
.tiles__tile[aria-pressed='true'] .tiles__glyph {
  color: #00a1ff;
  transform: scale(1.08);
}

.tiles__label {
  color: #a7b2bf;
  text-align: center;
}

.tiles__tile[aria-pressed='true'] .tiles__label {
  color: #fff;
}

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

/* ---------- 기본(칩) 모양 ---------- */
.filters {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.filters--dense {
  gap: 0.5rem;
}

.group legend {
  padding: 0;
  margin-bottom: 0.5rem;
}

.filters--dense .group legend {
  margin-bottom: 0.25rem;
}

.filters--dense :deep(.chip) {
  min-height: 1.75rem;
  padding: 0.125rem 0.5rem;
  gap: 0.25rem;
  font-size: 0.75rem;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.filters--dense .chips {
  gap: 0.25rem;
}

.group {
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;
}

.foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
}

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
