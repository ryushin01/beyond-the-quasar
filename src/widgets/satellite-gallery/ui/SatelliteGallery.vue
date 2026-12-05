<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { SatellitePlate, SatelliteTags, SatelliteWireframe, useTracking, type Satellite } from '@/entities/satellite'
import { useSatelliteFilter } from '@/features/filter-satellites'
import { CopyLinkButton } from '@/features/share-link'
import { WatchToggle } from '@/features/watch-satellite'
import { ROUTES } from '@/shared/config'
import { formatNumber } from '@/shared/lib'
import { DataRow } from '@/shared/ui'

const props = defineProps<{ satellites: Satellite[]; hideList?: boolean }>()

const { t, te } = useI18n()
const route = useRoute()
const router = useRouter()
const store = useSatelliteFilter()
const tracking = useTracking()

const visible = computed(() => store.apply(props.satellites))

/** 상세는 주소(`?sat=NORAD`)를 따르므로 링크로 바로 열 수 있습니다. */
const opened = computed(() => {
  const id = Number(route.query.sat)
  return (Number.isInteger(id) && props.satellites.find((satellite) => satellite.noradId === id)) || null
})
const isOpen = computed({
  get: () => opened.value !== null,
  set: (value) => {
    if (!value) closeDetail()
  },
})

function openDetail(satellite: Satellite): void {
  void router.replace({ query: { ...route.query, sat: String(satellite.noradId) } })
}
function closeDetail(): void {
  const { sat: _sat, ...query } = route.query
  void router.replace({ query })
}

const statusLabel = (code: string | null): string => (code && te(`status.${code}`) ? t(`status.${code}`) : t('status.unknown'))
const ownerLabel = (code: string | null): string | null => (code && te(`owners.${code}`) ? t(`owners.${code}`) : code)

function trackIt(satellite: Satellite): void {
  tracking.trackedId = satellite.noradId
  void router.push({ path: ROUTES.control, query: { sat: String(satellite.noradId) } })
}
</script>

<template>
  <div>
    <h2 class="sr-only">{{ t('control.roster') }}</h2>
    <p class="gallery__count" role="status">{{ t('filter.result', { n: visible.length }) }}</p>
    <p v-if="!visible.length" class="gallery__empty">{{ t('filter.empty') }}</p>
    <TransitionGroup v-else-if="!hideList" name="plate" tag="ul" class="gallery">
      <li v-for="satellite in visible" :key="satellite.noradId" class="gallery__item">
        <SatellitePlate :satellite="satellite" @open="openDetail(satellite)">
          <template #actions><WatchToggle :satellite="satellite" /></template>
        </SatellitePlate>
      </li>
    </TransitionGroup>

    <q-dialog v-model="isOpen" :aria-label="t('catalog.detail')">
      <q-card v-if="opened" square class="detail">
        <div class="detail__head">
          <div class="detail__top">
            <p class="label-mono">{{ t('catalog.detail') }} · #{{ opened.noradId }}</p>
            <WatchToggle :satellite="opened" />
          </div>
          <h2 class="detail__title">{{ opened.name }}</h2>
          <SatelliteTags :satellite="opened" />
          <SatelliteWireframe :satellite="opened" class="detail__wire" />
        </div>
        <!-- 값이 많으면 이 영역만 스크롤되므로 키보드로도 스크롤할 수 있게 합니다 -->
        <div class="detail__rows" role="group" tabindex="0" :aria-label="t('catalog.detail')">
          <dl class="detail__list">
            <DataRow :label="t('catalog.category')" :value="t(`categories.${opened.category}`)" />
            <DataRow :label="t('catalog.mission')" :value="t(`missions.${opened.mission}`)" />
            <DataRow :label="t('catalog.orbit')" :value="`${opened.orbit} · ${t(`orbits.${opened.orbit}`)}`" />
            <DataRow :label="t('catalog.owner')" :value="ownerLabel(opened.owner)" />
            <DataRow :label="t('catalog.status')" :value="statusLabel(opened.opsStatus)" />
            <DataRow :label="t('catalog.noradId')" :value="opened.noradId" />
            <DataRow :label="t('catalog.objectId')" :value="opened.objectId" />
            <DataRow :label="t('catalog.launch')" :value="opened.launchDate" />
            <DataRow :label="t('catalog.launchSite')" :value="opened.launchSite" />
            <DataRow :label="t('catalog.apogee')" :value="opened.apogeeKm === null ? null : `${formatNumber(opened.apogeeKm)} km`" />
            <DataRow :label="t('catalog.perigee')" :value="opened.perigeeKm === null ? null : `${formatNumber(opened.perigeeKm)} km`" />
            <DataRow :label="t('catalog.period')" :value="opened.periodMin === null ? null : `${formatNumber(opened.periodMin, 1)} min`" />
            <DataRow
              :label="t('catalog.inclination')"
              :value="opened.inclinationDeg === null ? null : `${formatNumber(opened.inclinationDeg, 2)}°`"
            />
            <DataRow :label="t('catalog.rcs')" :value="opened.rcsM2 === null ? null : `${formatNumber(opened.rcsM2, 2)} m²`" />
          </dl>
        </div>
        <q-card-actions align="right" class="detail__actions">
          <CopyLinkButton class="detail__share" />
          <q-btn v-close-popup flat no-caps :label="t('catalog.close')" />
          <q-btn unelevated square no-caps color="primary" :label="t('catalog.trackIt')" @click="trackIt(opened)" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<style scoped>
.gallery__count {
  margin: 0 0 1rem;
  color: #68717d;
  font: 600 0.8125rem/1 var(--catalog-sans, var(--font-mono));
  letter-spacing: -0.02em;
  text-transform: uppercase;
}

.gallery__empty {
  padding: 3rem 0;
  color: #a7b2bf;
  font-size: 1.125rem;
}

/* 칸 사이를 1px 선으로만 나눈 타일 격자(참고 사이트의 선택 패널) */
.gallery {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
  gap: 1px;
  margin: 0;
  padding: 1px;
  background: #1d2026;
  list-style: none;
}

.plate-move,
.plate-enter-active,
.plate-leave-active {
  transition:
    transform 0.6s var(--ease-out),
    opacity 0.35s ease;
}

.plate-enter-from,
.plate-leave-to {
  opacity: 0;
  transform: translateY(1.5rem) scale(0.96);
}

.plate-leave-active {
  position: absolute;
}

.detail {
  width: min(32rem, 94vw);
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: var(--raised);
  color: var(--ink);
}

.detail__head {
  padding: 1.25rem 1rem 1rem;
  border-bottom: 1px solid var(--line);
}

.detail__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.detail__share {
  margin-right: auto;
}

.detail__head .label-mono {
  margin: 0;
}

.detail__title {
  margin: 0.25rem 0 0.625rem;
  font: 800 1.75rem/1.1 var(--font-display);
}

.detail__wire {
  margin-top: 0.875rem;
}

.detail__rows {
  flex: 1;
  overflow-y: auto;
}

.detail__rows:focus-visible {
  outline-offset: -3px;
}

.detail__list {
  margin: 0;
}

.detail__actions {
  border-top: 1px solid var(--line);
}
</style>
