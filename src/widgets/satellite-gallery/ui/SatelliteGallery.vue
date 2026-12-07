<script setup lang="ts">
// 카탈로그의 위성 타일 목록과, 타일을 누르면 열리는 상세 대화상자입니다.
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

// satellites: 전체 위성, hideList: 목록은 숨기고 개수와 상세 대화상자만 쓸 때(분포도·3D 보기)
const { satellites, hideList } = defineProps<{ satellites: Satellite[]; hideList?: boolean }>()

const { t, te } = useI18n()
const route = useRoute()
const router = useRouter()
const store = useSatelliteFilter()
const tracking = useTracking()

// 필터를 통과한 위성들
const visible = computed(() => store.apply(satellites))

// 지금 상세를 열어 둔 위성. 상태를 따로 두지 않고 주소(?sat=NORAD번호)에서 읽으므로, 링크만으로 상세를 바로 열 수 있습니다.
// 주소 값은 누구나 바꿀 수 있어, 정수인지와 실제로 있는 위성인지 확인합니다. 없으면 null
const opened = computed(() => {
  const id = Number(route.query.sat)
  return (Number.isInteger(id) && satellites.find((satellite) => satellite.noradId === id)) || null
})
// 대화상자의 v-model용 "읽고 쓰는 computed": 열림 여부는 opened에서 읽고, 닫히면(false) 주소에서 sat을 지웁니다.
const isOpen = computed({
  get: () => opened.value !== null,
  set: (value) => {
    if (!value) closeDetail()
  },
})

// 상세 열기: 다른 쿼리(필터 등)는 그대로 두고 sat만 더합니다. replace라 방문 기록이 쌓이지 않습니다.
function openDetail(satellite: Satellite): void {
  void router.replace({ query: { ...route.query, sat: String(satellite.noradId) } })
}
// 상세 닫기: sat만 빼고 나머지 쿼리를 남깁니다(_sat은 "꺼내기만 하고 쓰지 않는 값"이라는 표시).
function closeDetail(): void {
  const { sat: _sat, ...query } = route.query
  void router.replace({ query })
}

// 운용 상태·운영 주체 코드를 사람이 읽는 이름으로. 번역이 없으면 "알 수 없음" 또는 코드 그대로
const statusLabel = (code: string | null): string => (code && te(`status.${code}`) ? t(`status.${code}`) : t('status.unknown'))
const ownerLabel = (code: string | null): string | null => (code && te(`owners.${code}`) ? t(`owners.${code}`) : code)

// "추적하기": 추적 대상으로 정하고 관제 화면으로 이동합니다.
function trackIt(satellite: Satellite): void {
  tracking.trackedId = satellite.noradId
  void router.push({ path: ROUTES.control, query: { sat: String(satellite.noradId) } })
}
</script>

<template>
  <div>
    <h2 class="sr-only">{{ t('control.roster') }}</h2>
    <!-- 결과 개수: 필터를 바꿀 때마다 화면 낭독기가 읽어 줍니다(role="status"). -->
    <p class="gallery__count" role="status">{{ t('filter.result', { n: visible.length }) }}</p>
    <p v-if="!visible.length" class="gallery__empty">{{ t('filter.empty') }}</p>
    <!-- TransitionGroup: 목록에 항목이 들어오고 나가고 자리를 옮길 때 CSS 전환(plate-*)을 붙여 줍니다. tag="ul"로 감싸는 요소를 정합니다. -->
    <TransitionGroup v-else-if="!hideList" name="plate" tag="ul" class="gallery">
      <li v-for="satellite in visible" :key="satellite.noradId" class="gallery__item">
        <SatellitePlate :satellite="satellite" @open="openDetail(satellite)">
          <template #actions><WatchToggle :satellite="satellite" /></template>
        </SatellitePlate>
      </li>
    </TransitionGroup>

    <!-- 상세 대화상자 -->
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
        <!-- 값이 많으면 이 영역만 스크롤됩니다. tabindex="0"으로 키보드 초점을 받아 화살표 키로도 스크롤할 수 있게 합니다. -->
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
            <!-- 값이 없으면(null) DataRow가 줄표를 보여 줍니다. 있을 때만 단위를 붙입니다. -->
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
/* 결과 개수 */
.gallery__count {
  margin: 0 0 1rem;
  color: #68717d;
  font: 600 0.8125rem/1 var(--catalog-sans, var(--font-mono));
  letter-spacing: -0.02em;
  text-transform: uppercase;
}

/* 결과가 없을 때 */
.gallery__empty {
  padding: 3rem 0;
  color: #a7b2bf;
  font-size: 1.125rem;
}

/* 타일 격자: 칸 폭 15rem 이상으로 자동 채움. gap 1px 사이로 바탕색이 비쳐 칸막이 선처럼 보입니다. */
.gallery {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
  gap: 1px;
  margin: 0;
  padding: 1px;
  background: #1d2026;
  list-style: none;
}

/* TransitionGroup이 붙이는 클래스들: 자리 이동(-move), 들어오는 중(-enter-active), 나가는 중(-leave-active)의 전환 시간 */
.plate-move,
.plate-enter-active,
.plate-leave-active {
  transition:
    transform 0.6s var(--ease-out),
    opacity 0.35s ease;
}

/* 들어오기 전과 나간 뒤의 모습: 투명하고 살짝 아래·작게 */
.plate-enter-from,
.plate-leave-to {
  opacity: 0;
  transform: translateY(1.5rem) scale(0.96);
}

/* 나가는 타일을 흐름에서 빼야(absolute) 남은 타일들이 부드럽게 자리를 메웁니다. */
.plate-leave-active {
  position: absolute;
}

/* 상세 카드: 화면의 90%를 넘지 않게 하고 세로로 쌓습니다. */
.detail {
  width: min(32rem, 94vw);
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: var(--raised);
  color: var(--ink);
}

/* 머리 부분(이름·태그·도식) */
.detail__head {
  padding: 1.25rem 1rem 1rem;
  border-bottom: 1px solid var(--line);
}

/* 번호와 관심 단추 줄 */
.detail__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

/* 링크 복사 단추를 왼쪽 끝으로 밀어 둡니다(margin-right: auto). */
.detail__share {
  margin-right: auto;
}

/* 작은 글자의 기본 여백 지우기 */
.detail__head .label-mono {
  margin: 0;
}

/* 위성 이름 */
.detail__title {
  margin: 0.25rem 0 0.625rem;
  font: 800 1.75rem/1.1 var(--font-display);
}

/* 선 도식 위 간격 */
.detail__wire {
  margin-top: 0.875rem;
}

/* 값 목록: 남는 높이를 차지하고 넘치면 스크롤 */
.detail__rows {
  flex: 1;
  overflow-y: auto;
}

/* 초점 테두리를 안쪽으로 그려 잘리지 않게 합니다. */
.detail__rows:focus-visible {
  outline-offset: -3px;
}

/* dl의 기본 여백 지우기 */
.detail__list {
  margin: 0;
}

/* 아래 단추 줄 */
.detail__actions {
  border-top: 1px solid var(--line);
}
</style>
