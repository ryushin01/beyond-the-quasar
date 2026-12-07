<script setup lang="ts">
// 위성 관제 화면입니다. 세 칸으로 이뤄집니다: 위성 명단(왼쪽) · 지도와 시간 조작(가운데) · 원격 측정과 임무 패널(오른쪽).
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { useMissionClock } from '@/entities/clock'
import { StaleSnapshotNotice, useSatelliteCatalog, useTracking } from '@/entities/satellite'
import { SiteSelect } from '@/features/change-site'
import { SatelliteFilterPanel, useSatelliteFilter } from '@/features/filter-satellites'
import { TimeControls } from '@/features/time-warp'
import { EASE, gsap, useMotionPreference } from '@/shared/motion'
import { PanelFrame } from '@/shared/ui'
import { GroundTrackMap } from '@/widgets/ground-track-map'
import { MissionPanels } from '@/widgets/mission-panels'
import { SatelliteRoster } from '@/widgets/satellite-roster'
import { TelemetryPanel } from '@/widgets/telemetry-panel'

import { useTrackedUrl } from '../lib/useTrackedUrl'

const { t } = useI18n()
const clock = useMissionClock()
const tracking = useTracking()
const filterStore = useSatelliteFilter()
const { enabled } = useMotionPreference()
const { satellites, staleDays, isPending, isError, refetch } = useSatelliteCatalog()

const root = useTemplateRef<HTMLElement>('root')
// 필터를 통과한 위성(지도에 찍음)
const filtered = computed(() => filterStore.apply(satellites.value))
// 추적 중인 위성. 저장된 번호의 위성이 없으면 목록의 첫 위성, 목록이 비었으면 null
const tracked = computed(() => satellites.value.find((item) => item.noradId === tracking.trackedId) ?? satellites.value[0] ?? null)

// 추적 위성과 주소(?sat=)를 맞춥니다.
useTrackedUrl(
  satellites,
  computed(() => tracked.value?.noradId ?? null),
)

// 이 화면이 보이는 동안 임무 시계를 돌립니다.
onMounted(() => clock.start())
onBeforeUnmount(() => clock.stop())

// 데이터가 준비되면 패널이 차례로 켜지는 연출을 합니다.
watch(
  isPending,
  (pending) => {
    if (pending || !enabled.value) return
    // 패널이 DOM에 그려진 다음 프레임에 시작합니다.
    requestAnimationFrame(() => {
      if (!root.value) return
      gsap.from(root.value.querySelectorAll('.console__cell'), {
        autoAlpha: 0,
        y: 14,
        duration: 0.7,
        ease: EASE.out,
        stagger: 0.06,
        // 끝난 뒤 GSAP이 넣은 스타일을 모두 지웁니다(남아 있으면 sticky·overflow 등에 영향을 줄 수 있음).
        clearProps: 'all',
      })
    })
  },
  { immediate: true },
)
</script>

<template>
  <div ref="root" class="console">
    <!-- 화면 제목은 눈에 보이지 않지만(sr-only) 화면 낭독기와 문서 구조를 위해 둡니다. -->
    <h1 class="sr-only">{{ t('control.title') }}</h1>

    <p v-if="isPending" class="console__state" role="status">{{ t('control.loading') }}</p>
    <div v-else-if="isError" class="console__state" role="alert">
      <p>{{ t('control.loadError') }}</p>
      <q-btn outline square no-caps :label="t('control.retry')" @click="refetch()" />
    </div>

    <template v-else>
      <StaleSnapshotNotice v-if="staleDays" class="console__stale" :days="staleDays" />
      <!-- 왼쪽: 필터와 위성 명단 -->
      <PanelFrame :title="t('control.roster')" code="AST" class="console__cell console__roster">
        <div class="console__filters"><SatelliteFilterPanel :satellites="satellites" dense /></div>
        <SatelliteRoster :satellites="satellites" />
      </PanelFrame>

      <!-- 가운데: 지도와 시간 조작. 지도에서 위성을 누르면($event가 그 번호) 추적합니다. -->
      <PanelFrame :title="t('control.map')" code="MAP" class="console__cell console__map">
        <GroundTrackMap :satellites="filtered" :tracked="tracked" @select="tracking.trackedId = $event" />
        <div class="console__time"><TimeControls /></div>
      </PanelFrame>

      <!-- 오른쪽: 원격 측정(제목 옆에 관측지 선택)과 임무 패널 -->
      <div class="console__side">
        <PanelFrame :title="t('control.telemetry')" code="TLM" class="console__cell">
          <template #actions
            ><div class="console__site"><SiteSelect :label="t('control.site')" /></div
          ></template>
          <TelemetryPanel v-if="tracked" :satellite="tracked" />
        </PanelFrame>
        <MissionPanels v-if="tracked" class="console__cell" :satellite="tracked" :satellites="satellites" />
      </div>
    </template>
  </div>
</template>

<style scoped>
/* 좁은 화면: 세 구역을 위아래로 쌓습니다. */
.console {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

/* 오래된 스냅샷 경고(전체 폭) */
.console__stale {
  grid-column: 1 / -1;
  margin: 0.75rem var(--margin) 0;
}

/* 받는 중·오류 안내 */
.console__state {
  padding: 3rem var(--margin);
}

/* 구역 사이의 선 */
.console__roster,
.console__map,
.console__side {
  border-bottom: 1px solid var(--line);
}

/* 필터 영역 */
.console__filters {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--line);
}

/* 좁은 화면에서는 명단 높이를 24rem으로 제한합니다(:deep으로 자식 컴포넌트 안쪽에 적용). */
.console__roster :deep(.roster__list) {
  max-height: 24rem;
}

/* 지도 구역의 최소 높이 */
.console__map {
  min-height: 34rem;
}

/* 시간 조작 줄 */
.console__time {
  padding: 0.625rem 1rem;
  border-top: 1px solid var(--line);
}

/* 관측지 선택 상자의 최소 폭 */
.console__site {
  min-width: 9rem;
}

/* 오른쪽 구역: 세로로 쌓기 */
.console__side {
  display: flex;
  flex-direction: column;
}

/* 넓은 화면: 명단 | 지도 | 패널 세 칸으로 나누고, 머리글을 뺀 화면 높이에 꼭 맞춥니다(페이지가 아니라 칸 안에서 스크롤).
   min-height: 0은 격자 칸이 내용보다 작아질 수 있게 해 안쪽 스크롤이 되게 합니다. */
@media (width >= 1100px) {
  .console {
    grid-template-columns: 19rem minmax(0, 1fr) 23rem;
    height: calc(100dvh - var(--chrome-height));
    min-height: 40rem;
  }

  .console__roster,
  .console__map,
  .console__side {
    min-height: 0;
    border-bottom: 0;
  }

  .console__roster {
    border-right: 1px solid var(--line);
  }

  .console__roster :deep(.roster__list) {
    max-height: none;
  }

  .console__side {
    border-left: 1px solid var(--line);
    overflow-y: auto;
  }
}
</style>
