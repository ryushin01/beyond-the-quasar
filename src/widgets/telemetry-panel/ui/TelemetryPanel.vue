<script setup lang="ts">
// 추적 위성의 원격 측정 패널입니다. 지금 위치·고도·속도·관측지에서 본 방향과, 한 궤도 동안의 고도 변화를 작은 그래프로 보여 줍니다.
// extent: 배열에서 [최솟값, 최댓값]을 구하는 d3 함수
import { extent } from 'd3-array'
import { line } from 'd3-shape'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { useMissionClock } from '@/entities/clock'
import { useObserver } from '@/entities/observer'
import { lookAngleAt, orbitalPeriodMin, SatelliteTags, stateAt, toSatrec, type Satellite } from '@/entities/satellite'
import { CopyLinkButton } from '@/features/share-link'
import { WatchToggle } from '@/features/watch-satellite'
import { DAY_MS, formatDms, formatNumber, linearScale, MINUTE_MS } from '@/shared/lib'
import { DataRow } from '@/shared/ui'

const { satellite } = defineProps<{ satellite: Satellite }>()

const { t } = useI18n()
const clock = useMissionClock()
const observer = useObserver()

// 계산용 궤도 레코드(위성이 바뀔 때만 다시 만듦)
const satrec = computed(() => toSatrec(satellite.line1, satellite.line2))
// 지금 상태(위도·경도·고도·속력). 시계가 갈 때마다 다시 계산됩니다.
const state = computed(() => stateAt(satrec.value, clock.now))
// 관측지에서 본 방향과 거리
const look = computed(() => lookAngleAt(satrec.value, clock.now, observer.site))
// 교신 가능 여부: 고도각 5° 이상
const inContact = computed(() => (look.value?.elevation ?? -90) >= 5)
// 궤도 주기(분)
const period = computed(() => orbitalPeriodMin(satellite.line2))
// 궤도 요소(TLE)를 잰 지 며칠 됐는지
const tleAge = computed(() => Math.max(0, Math.floor((clock.now.getTime() - satellite.epoch.getTime()) / DAY_MS)))

// 작은 그래프의 좌표 크기
const WIDTH = 320
const HEIGHT = 56

// 지금부터 한 궤도 동안의 고도 변화 그래프입니다.
// [성능] 61번의 위치 계산이 필요해, 임무 시각이 1분 바뀔 때만 다시 계산합니다.
const profileMinute = computed(() => Math.floor(clock.now.getTime() / MINUTE_MS))
const profile = computed(() => {
  const start = profileMinute.value * MINUTE_MS
  const samples: { minute: number; altitude: number }[] = []
  // 한 주기를 60칸으로 나눠 고도를 잽니다.
  for (let i = 0; i <= 60; i += 1) {
    const minute = (period.value * i) / 60
    const sample = stateAt(satrec.value, new Date(start + minute * MINUTE_MS))
    if (sample) samples.push({ minute, altitude: sample.altitudeKm })
  }
  // 최저·최고 고도. 표본이 없을 때를 대비해 기본값을 둡니다.
  const [min = 0, max = 1] = extent(samples, (sample) => sample.altitude)
  // 위아래 여백: 고도 폭의 15%(원 궤도처럼 폭이 거의 없으면 최소 0.5 km)
  const pad = Math.max(0.5, (max - min) * 0.15)
  const x = linearScale([0, period.value], [0, WIDTH])
  // y는 아래로 커지므로 치역을 거꾸로 줍니다.
  const y = linearScale([min - pad, max + pad], [HEIGHT - 4, 4])
  return {
    min,
    max,
    path:
      line<{ minute: number; altitude: number }>()
        .x((sample) => x(sample.minute))
        .y((sample) => y(sample.altitude))(samples) ?? '',
  }
})
</script>

<template>
  <div class="telemetry">
    <div class="telemetry__head">
      <div class="telemetry__title">
        <p class="telemetry__name">{{ satellite.name }}</p>
        <WatchToggle :satellite="satellite" />
      </div>
      <SatelliteTags :satellite="satellite" />
      <p class="telemetry__mission">{{ t(`missions.${satellite.mission}`) }}</p>
      <CopyLinkButton />
    </div>
    <!-- 값 목록. 위치를 계산하지 못했으면(state가 null) null을 넘겨 줄표가 보이게 합니다. -->
    <dl class="telemetry__rows">
      <DataRow :label="t('control.latitude')" :value="state ? formatDms(state.latitude, 'N', 'S') : null" />
      <DataRow :label="t('control.longitude')" :value="state ? formatDms(state.longitude, 'E', 'W') : null" />
      <DataRow :label="t('control.altitude')" :value="state ? `${formatNumber(state.altitudeKm, 1)} km` : null" />
      <DataRow :label="t('control.speed')" :value="state ? `${formatNumber(state.speedKmS, 2)} km/s` : null" />
      <DataRow :label="t('control.period')" :value="`${formatNumber(period, 1)} min`" />
      <DataRow
        :label="t('control.inclination')"
        :value="satellite.inclinationDeg === null ? null : `${formatNumber(satellite.inclinationDeg, 2)}°`"
      />
      <DataRow
        :label="t('control.azel')"
        :value="look ? `${formatNumber(look.azimuth, 1)}° / ${formatNumber(look.elevation, 1)}°` : null"
      />
      <DataRow :label="t('control.range')" :value="look ? `${formatNumber(look.rangeKm)} km` : null" />
      <!-- 교신 상태는 색을 입혀야 해서 value 대신 slot으로 내용을 넣습니다. -->
      <DataRow :label="t('control.contact')">
        <span :class="inContact ? 'telemetry__on' : 'telemetry__off'">{{
          inContact ? t('control.inContact') : t('control.noContact')
        }}</span>
      </DataRow>
      <DataRow :label="t('control.tleAge')" :value="t('control.tleAgeValue', { n: tleAge })" />
    </dl>
    <!-- 고도 변화 그래프: 설명 글(figcaption)에 최저–최고 고도를 적고, 그림 자체는 장식으로 둡니다. -->
    <figure class="telemetry__chart">
      <figcaption class="label-mono">
        {{ t('control.altitudeProfile') }} · {{ formatNumber(profile.min) }}–{{ formatNumber(profile.max) }} km
      </figcaption>
      <!-- preserveAspectRatio="none": 비율을 무시하고 칸에 꽉 채웁니다. non-scaling-stroke로 선 굵기는 유지합니다. -->
      <svg :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" preserveAspectRatio="none" aria-hidden="true">
        <path :d="profile.path" fill="none" stroke="var(--signal-text)" stroke-width="1.5" vector-effect="non-scaling-stroke" />
      </svg>
    </figure>
  </div>
</template>

<style scoped>
/* 이름과 관심 단추 줄 */
.telemetry__title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

/* 머리 부분: 이름·태그·임무·링크 복사를 세로로 */
.telemetry__head {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--line);
}

/* 위성 이름 */
.telemetry__name {
  margin: 0;
  font: 800 1.25rem/1.1 var(--font-display);
  font-stretch: 100%;
}

/* 임무 이름 */
.telemetry__mission {
  margin: 0;
  color: var(--muted);
  font-size: 0.8125rem;
}

/* dl의 기본 여백 지우기 */
.telemetry__rows {
  margin: 0;
}

/* 교신 가능: 신호색 */
.telemetry__on {
  color: var(--signal-text);
}

/* 교신 불가: 흐리게 */
.telemetry__off {
  color: var(--muted);
}

/* 그래프 영역 */
.telemetry__chart {
  margin: 0;
  padding: 0.625rem 1rem;
}

/* 그래프: 폭을 채우고 높이 3.5rem */
.telemetry__chart svg {
  display: block;
  width: 100%;
  height: 3.5rem;
  margin-top: 0.25rem;
}
</style>
