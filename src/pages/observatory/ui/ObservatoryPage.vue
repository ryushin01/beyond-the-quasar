<script setup lang="ts">
// 천체 관측 화면입니다. 오늘 밤 요약 → (일식·월식 패널) → 하늘 지도와 관측 대상 → 고도 차트 → 우주 위험 요소 → 관측 일지 순서입니다.
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

import { useMissionClock } from '@/entities/clock'
import { useObserver } from '@/entities/observer'
import { useSatelliteCatalog } from '@/entities/satellite'
import { eclipseWindow, isEclipseId, TARGETS, type SkyBodyName } from '@/entities/sky'
import { SiteSelect } from '@/features/change-site'
import { ObservationLog } from '@/features/log-observation'
import { formatUtc, HOUR_MS, MINUTE_MS } from '@/shared/lib'
import { EASE, gsap, useMotionPreference, useSmoothScroll } from '@/shared/motion'
import { PanelFrame, ToggleChip } from '@/shared/ui'
import { AltitudeChart } from '@/widgets/altitude-chart'
import { FovSimulator } from '@/widgets/fov-simulator'
import { NightBrief } from '@/widgets/night-brief'
import { SkyDome } from '@/widgets/sky-dome'
import { SpaceHazards } from '@/widgets/space-hazards'
import { TargetList } from '@/widgets/target-list'

import { parsePinnedTime } from '../lib/pinned-time'
import EclipsePanel from './EclipsePanel.vue'

useSmoothScroll()

const { t } = useI18n()
const clock = useMissionClock()
const { enabled } = useMotionPreference()
const { satellites } = useSatelliteCatalog()
const route = useRoute()
const observer = useObserver()

// 하늘 지도를 다시 계산하는 간격
const SKY_STEP_MS = 5000

const root = useTemplateRef<HTMLElement>('root')
// 고른 관측 대상(처음에는 목록의 첫 대상)
const selectedId = ref(TARGETS[0]!.id)
// 시각 슬라이더: 기준 시각에서 몇 시간 뒤를 볼지
const offsetHours = ref(0)
// 하늘 지도에 위성을 함께 보일지
const showSatellites = ref(true)

const selected = computed(() => TARGETS.find((target) => target.id === selectedId.value) ?? TARGETS[0]!)
// [성능] 하늘 지도는 천체·위성 약 200개를 계산하므로, 시계 틱(0.25초)이 아니라 5초 단위 값이 바뀔 때만 다시 계산합니다.
const skyStep = computed(() => Math.floor(clock.now.getTime() / SKY_STEP_MS))
// 이벤트 화면에서 ?at=시각으로 넘어오면 "지금" 대신 그 시각을 기준으로 봅니다(형식·범위 검사를 통과한 값만).
const pinned = computed(() => parsePinnedTime(route.query.at))
const baseTime = computed(() => pinned.value?.getTime() ?? skyStep.value * SKY_STEP_MS)
// 일식·월식에서 넘어왔으면(?event=) 그 식의 정보를 구합니다. 주소 값은 허용 목록(isEclipseId)으로 걸러 받습니다.
const eclipse = computed(() => {
  const id = route.query.event
  return pinned.value && isEclipseId(id) ? eclipseWindow(id, pinned.value, observer.site) : null
})
// 식을 볼 때의 슬라이더: 절정에서 몇 분 떨어져 볼지. 다른 식으로 바뀌면 절정(0)으로 되돌립니다.
const eclipseOffset = ref(0)
watch(eclipse, () => (eclipseOffset.value = 0))
// 하늘 지도에 그릴 시각: 식을 볼 때는 "절정 + 분", 아니면 "기준 시각 + 시간"
const skyDate = computed(() =>
  eclipse.value
    ? new Date(eclipse.value.peak.getTime() + eclipseOffset.value * MINUTE_MS)
    : new Date(baseTime.value + offsetHours.value * HOUR_MS),
)
// 하늘 지도에서 강조할 천체: 일식은 해와 달, 월식은 달
const highlight = computed<SkyBodyName[]>(() => (eclipse.value?.id === 'solarEclipse' ? ['Sun', 'Moon'] : eclipse.value ? ['Moon'] : []))
// 슬라이더 설명 글
const startLabel = computed(() => (pinned.value ? t('observatory.pinnedStart') : t('observatory.now')))
const offsetLabel = computed(() =>
  offsetHours.value === 0
    ? startLabel.value
    : t(pinned.value ? 'observatory.pinnedValue' : 'observatory.skyTimeValue', { n: offsetHours.value }),
)

// 첫 화면 연출 묶음
let context: gsap.Context | undefined

onMounted(() => {
  // 이 화면이 보이는 동안 임무 시계를 돌립니다.
  clock.start()
  if (!enabled.value) return
  // 제목이 아래에서 올라오고, 소개가 나타나고, 하늘 지도가 살짝 돌며 커집니다.
  context = gsap.context(() => {
    gsap.from('.observatory__title > span', { yPercent: 110, duration: 1.1, ease: EASE.out })
    gsap.from('.observatory__intro > *', { autoAlpha: 0, y: 16, duration: 0.8, ease: EASE.soft, delay: 0.25, stagger: 0.08 })
    gsap.from('.observatory__dome', { scale: 0.86, rotate: -14, autoAlpha: 0, duration: 1.4, ease: EASE.out, delay: 0.15 })
  }, root.value ?? undefined)
})
onBeforeUnmount(() => {
  clock.stop()
  context?.revert()
})
</script>

<template>
  <div ref="root" class="observatory">
    <header class="observatory__head">
      <h1 class="observatory__title">
        <span>{{ t('observatory.title') }}</span>
      </h1>
      <div class="observatory__intro">
        <p>{{ t('observatory.lead') }}</p>
        <SiteSelect :label="t('observatory.site')" />
        <!-- 고정 시각으로 보고 있을 때의 안내와, 지금으로 돌아가는 링크(쿼리를 비운 같은 화면) -->
        <p v-if="pinned" class="observatory__pinned" role="status">
          {{ t('observatory.pinnedNotice', { time: formatUtc(pinned, true) }) }}
          <RouterLink :to="{ query: {} }" class="observatory__pinned-reset">{{ t('observatory.pinnedReset') }}</RouterLink>
        </p>
      </div>
    </header>

    <!-- 오늘 밤 요약 -->
    <PanelFrame :title="t('observatory.brief')" code="BRF" class="observatory__brief">
      <NightBrief :date="pinned ?? clock.now" />
    </PanelFrame>

    <!-- 일식·월식 패널(식에서 넘어왔을 때만). v-model:offset으로 슬라이더 값을 주고받습니다. -->
    <PanelFrame v-if="eclipse" :title="t('observatory.eclipse.title')" code="ECL" class="observatory__eclipse">
      <EclipsePanel v-model:offset="eclipseOffset" :eclipse="eclipse" :date="skyDate" />
    </PanelFrame>

    <!-- 하늘 지도(왼쪽)와 관측 대상 목록(오른쪽) -->
    <div class="observatory__sky">
      <PanelFrame :title="t('observatory.sky')" code="SKY" class="observatory__panel">
        <div class="observatory__dome">
          <SkyDome
            :date="skyDate"
            :selected-id="selectedId"
            :highlight="highlight"
            :satellites="showSatellites ? satellites : []"
            @select="selectedId = $event"
          />
        </div>
        <div class="observatory__controls">
          <!-- 시각 슬라이더(식을 볼 때는 식 패널의 슬라이더가 대신함) -->
          <div v-if="!eclipse" class="observatory__slider">
            <p class="label-mono" aria-hidden="true">{{ t('observatory.skyTime') }} · {{ offsetLabel }} · {{ formatUtc(skyDate, true) }}</p>
            <q-slider
              v-model="offsetHours"
              :min="0"
              :max="24"
              :step="1"
              color="primary"
              :aria-label="t('observatory.skyTime')"
              :aria-valuetext="offsetLabel"
            />
          </div>
          <ToggleChip :label="t('observatory.showSatellites')" :pressed="showSatellites" @toggle="showSatellites = !showSatellites" />
          <!-- 위성 통과 궤적의 범례(위성을 보일 때만) -->
          <p v-if="showSatellites" class="label-mono observatory__legend">{{ t('observatory.trackLegend') }}</p>
        </div>
      </PanelFrame>

      <div class="observatory__column">
        <PanelFrame :title="t('observatory.targets')" code="TGT">
          <TargetList :date="skyDate" :selected-id="selectedId" @select="selectedId = $event" />
        </PanelFrame>
      </div>
    </div>

    <!-- 고른 대상의 고도 차트 -->
    <PanelFrame :title="`${t('observatory.chart')} · ${selected.name}`" code="ALT" class="observatory__chart">
      <div class="observatory__pad"><AltitudeChart :target="selected" :from="pinned ?? clock.now" /></div>
    </PanelFrame>

    <!-- 우주 기상과 소행성 접근 -->
    <!-- 화각 시뮬레이터: 위 목록에서 고른 대상이 내 장비로 얼마만 하게 찍히는지 미리 봅니다. -->
    <PanelFrame :title="`${t('observatory.fov')} · ${selected.name}`" code="FOV" class="observatory__fov">
      <FovSimulator :target="selected" />
    </PanelFrame>

    <PanelFrame :title="t('hazards.title')" code="HAZ" class="observatory__hazards">
      <SpaceHazards />
    </PanelFrame>

    <!-- 관측 일지 -->
    <PanelFrame :title="t('log.title')" code="LOG" class="observatory__log">
      <div class="observatory__pad"><ObservationLog :target-name="selected.name" /></div>
    </PanelFrame>
  </div>
</template>

<style scoped>
/* 화면 여백 */
.observatory {
  padding: clamp(2rem, 5vw, 4.5rem) var(--margin) clamp(4rem, 8vw, 7rem);
}

/* 머리 부분: 12칸 격자(제목 8칸 + 소개 4칸) */
.observatory__head {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  align-items: end;
  gap: 1rem var(--gutter);
  margin-bottom: clamp(2rem, 5vw, 4rem);
}

/* 큰 제목. overflow: hidden은 글자가 아래에서 올라오는 연출의 가림막입니다. */
.observatory__title {
  grid-column: span 8;
  margin: 0;
  overflow: hidden;
  padding-bottom: 0.14em;
  font-size: clamp(2.75rem, 9vw, 9rem);
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.03em;
}

/* 움직이는 글자 */
.observatory__title > span {
  display: inline-block;
}

/* 소개 글과 관측지 선택 */
.observatory__intro {
  grid-column: span 4;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

/* 고정 시각 안내 상자 */
.observatory__pinned {
  padding: 0.75rem 1rem;
  border: 1px solid var(--signal-text);
  font: 500 0.8125rem/1.6 var(--font-mono);
}

/* "지금으로" 링크(누르는 높이 44px) */
.observatory__pinned-reset {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  color: var(--signal-text);
  font-weight: 700;
}

/* 문단 기본 여백 지우기 */
.observatory__intro p {
  margin: 0;
  line-height: 1.5;
}

/* 패널들의 공통 테두리와 아래 간격 */
.observatory__brief,
.observatory__eclipse,
.observatory__sky,
.observatory__chart,
.observatory__fov,
.observatory__hazards,
.observatory__log {
  border: 1px solid var(--line);
  margin-bottom: var(--gutter);
}

/* 좁은 화면: 하늘 지도와 목록을 위아래로 */
.observatory__sky {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

/* 하늘 지도 영역(최대 44rem, 가운데) */
.observatory__dome {
  padding: 1rem;
  max-width: 44rem;
  width: 100%;
  margin-inline: auto;
}

/* 지도 아래 조작 줄: 슬라이더와 위성 표시 칩 */
.observatory__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1.5rem;
  padding: 0.75rem 1rem;
  border-top: 1px solid var(--line);
}

/* 위성 통과 궤적의 범례: 조작부 아래 한 줄을 통째로 씁니다. */
.observatory__legend {
  flex: 1 0 100%;
  margin: 0;
}

/* 슬라이더: 남는 폭을 차지(최소 18rem쯤) */
.observatory__slider {
  flex: 1 1 18rem;
  min-width: 0;
}

/* 문단 기본 여백 지우기 */
.observatory__slider p {
  margin: 0;
}

/* 패널 안쪽 여백 */
.observatory__pad {
  padding: 1rem;
}

/* 넓은 화면: 하늘 지도(왼쪽)와 목록(오른쪽 24rem)을 나란히 */
@media (width >= 1000px) {
  .observatory__sky {
    grid-template-columns: minmax(0, 1fr) 24rem;
  }

  .observatory__column {
    border-left: 1px solid var(--line);
  }
}

/* 좁은 화면: 제목과 소개가 각각 전체 폭 */
@media (width <= 760px) {
  .observatory__title,
  .observatory__intro {
    grid-column: 1 / -1;
  }
}
</style>
