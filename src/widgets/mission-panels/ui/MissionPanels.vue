<script setup lang="ts">
// 관제 화면 오른쪽 아래의 탭 패널입니다: 통과 예측 / 일정 / 명령 전송 / 상공 위성 / 근접 위성.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { useMissionClock } from '@/entities/clock'
import { useObserver } from '@/entities/observer'
import {
  lookAngleAt,
  nearestJob,
  passBrightness,
  passesJob,
  toSatrec,
  toSite,
  toTle,
  useOrbitJob,
  type LookAngle,
  type PassBrightness,
  type Satellite,
} from '@/entities/satellite'
import { ExportPassesButton } from '@/features/export-passes'
import { UplinkForm } from '@/features/send-command'
import { formatDuration, formatNumber, formatUtc, MINUTE_MS } from '@/shared/lib'

import PassTimeline from './PassTimeline.vue'

// satellite: 추적 중인 위성, satellites: 전체 위성 목록(상공·근접 계산에 씀)
const { satellite, satellites } = defineProps<{ satellite: Satellite; satellites: Satellite[] }>()

const { t } = useI18n()
const clock = useMissionClock()
const observer = useObserver()

// 지금 고른 탭
const tab = ref<'passes' | 'schedule' | 'uplink' | 'overflight' | 'proximity'>('passes')

// 탭 내용 영역의 이름(화면 낭독기용). 고른 탭의 이름과 같습니다.
const tabLabel = computed(
  () =>
    ({
      passes: t('control.tabPasses'),
      schedule: t('control.tabSchedule'),
      uplink: t('control.tabUplink'),
      overflight: t('control.tabOverflight'),
      proximity: t('control.tabProximity'),
    })[tab.value],
)

// 추적 위성의 계산용 레코드와 관측지 이름
const satrec = computed(() => toSatrec(satellite.line1, satellite.line2))
const siteName = computed(() => t(`sites.${observer.siteId}`))
// 고도각이 이 값(도) 이상이면 "교신 가능·상공에 있음"으로 봅니다.
const CONTACT_ELEVATION = 5

// [성능] 통과 예측은 24시간을 훑는 비싼 계산이라, 임무 시각이 1분 바뀔 때만 다시 합니다.
const minuteKey = computed(() => Math.floor(clock.now.getTime() / MINUTE_MS))
// [성능] 계산은 웹 워커가 합니다(useOrbitJob). 그동안 화면(지구본·시계)이 멈추지 않습니다.
const { result: predicted, ready: passesReady } = useOrbitJob(
  () =>
    // 정지궤도 위성은 하늘의 한 자리에 머물러 "통과"가 없습니다(일감 없음).
    satellite.orbit === 'GEO'
      ? null
      : // 워커로 보낼 수 있게 반응형 객체에서 값만 뽑아 새 객체로 만듭니다.
        { kind: 'passes' as const, tle: toTle(satellite), site: toSite(observer.site), fromMs: minuteKey.value * MINUTE_MS },
  passesJob,
  [],
)
// 가장 높이 뜬 순간에 위성은 햇빛을 받고 하늘은 어두우면 보일 수 있고, 그때의 밝기(겉보기 등급)를 어림합니다(통과마다 한 번이라 가벼워 여기서 계산).
// brightness: 보일 수 없으면 null. visible: 맨눈으로 볼 수 있는 밝기인지(달력 내보내기의 제목 표시에도 씀)
const passes = computed(() =>
  predicted.value.map((pass) => {
    const brightness = passBrightness(satellite, satrec.value, pass, observer.site)
    return { ...pass, brightness, visible: brightness?.nakedEye ?? false }
  }),
)
// 등급 표시(표 칸이 좁아 숫자만): 분류별 대푯값으로 어림한 것은 믿을 만한 자리가 적어 정수로, 나머지는 소수 첫째 자리까지
const magnitudeLabel = (brightness: PassBrightness): string => formatNumber(brightness.magnitude, brightness.source === 'typical' ? 0 : 1)
// 보일 수 있는 통과가 하나라도 있는지(표 설명에 안내를 덧붙임)
const hasVisible = computed(() => passes.value.some((pass) => pass.brightness))
// 내려받을 파일 이름: 위성 이름을 소문자·줄표로 바꿉니다(파일 이름에 못 쓰는 글자 제거). 남는 글자가 없으면 번호를 씁니다.
const exportName = computed(
  () =>
    `${
      satellite.name
        .replace(/[^A-Za-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase() || satellite.noradId
    }-passes.ics`,
)

// 지금 교신할 수 있으면 위성까지의 거리(km), 아니면 null. 명령 전송 폼에 넘깁니다.
const contactRange = computed(() => {
  const look = lookAngleAt(satrec.value, clock.now, observer.site)
  return look && look.elevation >= CONTACT_ELEVATION ? look.rangeKm : null
})

// [성능] 아래 두 목록은 위성 전체를 계산하므로, 시계 틱(0.25초)이 아니라 1초에 한 번만 다시 계산합니다.
const secondKey = computed(() => Math.floor(clock.now.getTime() / 1000))

// 지금 관측지 상공에 떠 있는 위성들(고도각이 높은 순서). 그 탭을 볼 때만 계산합니다.
const overhead = computed(() => {
  if (tab.value !== 'overflight') return []
  const date = new Date(secondKey.value * 1000)
  return (
    satellites
      // flatMap으로 "계산 + 거르기"를 한 번에: 기준에 못 미치면 빈 배열(= 제외)을 돌려줍니다.
      // 이렇게 하면 결과의 look이 null이 아님을 타입 검사기가 알아, 템플릿에서 !를 붙일 필요가 없습니다.
      .flatMap((item): { satellite: Satellite; look: LookAngle }[] => {
        const look = lookAngleAt(toSatrec(item.line1, item.line2), date, observer.site)
        return look && look.elevation >= CONTACT_ELEVATION ? [{ satellite: item, look }] : []
      })
      .sort((a, b) => b.look.elevation - a.look.elevation)
  )
})
const overheadMilitary = computed(() => overhead.value.filter((row) => row.satellite.category === 'military').length)

// 추적 위성에 가장 가까운 위성 8기. 그 탭을 볼 때만 계산합니다(웹 워커가 위성 전체와의 거리를 재고 번호와 거리만 돌려줌).
const { result: nearestRows } = useOrbitJob(
  () =>
    tab.value === 'proximity'
      ? {
          kind: 'nearest' as const,
          tle: toTle(satellite),
          // 자기 자신은 뺍니다.
          others: satellites.filter((item) => item.noradId !== satellite.noradId).map(toTle),
          atMs: secondKey.value * 1000,
          limit: 8,
        }
      : null,
  nearestJob,
  [],
)
// 돌아온 번호를 위성 정보로 바꿉니다(목록에 없는 번호는 뺌).
const nearest = computed(() => {
  const byId = new Map(satellites.map((item) => [item.noradId, item]))
  return nearestRows.value.flatMap(({ noradId, km }) => {
    const item = byId.get(noradId)
    return item ? [{ satellite: item, km }] : []
  })
})
</script>

<template>
  <div class="panels">
    <q-tabs v-model="tab" dense no-caps align="justify" indicator-color="transparent" class="panels__tabs" :aria-label="t('control.tabs')">
      <q-tab name="passes" :label="t('control.tabPasses')" />
      <q-tab name="schedule" :label="t('control.tabSchedule')" />
      <q-tab name="uplink" :label="t('control.tabUplink')" />
      <q-tab name="overflight" :label="t('control.tabOverflight')" />
      <q-tab name="proximity" :label="t('control.tabProximity')" />
    </q-tabs>

    <!-- 탭 내용. tabindex="0": 안에서 스크롤되는 영역이라 키보드로도 초점을 받아 스크롤할 수 있게 합니다. -->
    <div class="panels__body" role="tabpanel" tabindex="0" :aria-label="tabLabel">
      <!-- ① 통과 예측 -->
      <template v-if="tab === 'passes'">
        <p v-if="satellite.orbit === 'GEO'" class="panels__note">{{ t('passes.geostationary') }}</p>
        <!-- passesReady: 계산이 끝난 뒤에만 "없음"을 알립니다(계산 중에 잠깐 비치지 않게). -->
        <p v-else-if="!passes.length && passesReady" class="panels__note">{{ t('passes.none') }}</p>
        <table v-else-if="passes.length" class="table">
          <!-- caption: 표의 제목. 화면 낭독기가 표에 들어갈 때 읽습니다. -->
          <caption>
            {{
              t('passes.caption', { site: siteName })
            }}<template v-if="hasVisible"> · {{ t('passes.visibleNote') }}</template>
          </caption>
          <thead>
            <tr>
              <!-- scope="col": 이 칸이 "열의 제목"임을 알립니다. -->
              <th scope="col">{{ t('passes.aos') }}</th>
              <th scope="col">{{ t('passes.los') }}</th>
              <th scope="col">{{ t('passes.duration') }}</th>
              <th scope="col">{{ t('passes.max') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="pass in passes" :key="pass.aos.getTime()">
              <td>{{ formatUtc(pass.aos) }}</td>
              <td>{{ formatUtc(pass.los) }}</td>
              <td>{{ formatDuration((pass.los.getTime() - pass.aos.getTime()) / 1000) }}</td>
              <!-- 맨눈·쌍안경 표시가 붙으면 길어지므로 이 칸만 줄바꿈을 허용합니다. -->
              <td class="panels__max">
                {{ formatNumber(pass.maxElevation, 0) }}°<span
                  v-if="pass.brightness"
                  class="panels__visible"
                  :class="{ 'panels__visible--faint': !pass.brightness.nakedEye }"
                  >{{ pass.brightness.nakedEye ? t('passes.visible') : t('passes.faint') }} {{ magnitudeLabel(pass.brightness) }}</span
                >
              </td>
            </tr>
          </tbody>
        </table>
        <div v-if="passes.length" class="panels__actions">
          <ExportPassesButton
            :items="[{ noradId: satellite.noradId, name: satellite.name, passes }]"
            :site-name="siteName"
            :filename="exportName"
          />
        </div>
      </template>

      <!-- ② 관심 위성들의 24시간 일정 -->
      <PassTimeline v-else-if="tab === 'schedule'" :satellite="satellite" :satellites="satellites" />

      <!-- ③ 명령 전송(시뮬레이션) -->
      <UplinkForm v-else-if="tab === 'uplink'" :norad-id="satellite.noradId" :satellite-name="satellite.name" :range-km="contactRange" />

      <!-- ④ 지금 상공에 있는 위성 -->
      <template v-else-if="tab === 'overflight'">
        <p class="panels__stats">
          <span>{{ t('overflight.total', { n: overhead.length }) }}</span>
          <span class="panels__mil">{{ t('overflight.military', { n: overheadMilitary }) }}</span>
        </p>
        <p v-if="!overhead.length" class="panels__note">{{ t('overflight.none') }}</p>
        <table v-else class="table">
          <caption>
            {{
              t('overflight.caption', { site: siteName })
            }}
          </caption>
          <thead>
            <tr>
              <th scope="col">{{ t('overflight.name') }}</th>
              <th scope="col">{{ t('overflight.azel') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in overhead" :key="row.satellite.noradId">
              <!-- scope="row": 이 칸이 "행의 제목"(위성 이름)임을 알립니다. -->
              <th scope="row" :class="{ table__mil: row.satellite.category === 'military' }">{{ row.satellite.name }}</th>
              <td>{{ formatNumber(row.look.azimuth) }}° / {{ formatNumber(row.look.elevation) }}°</td>
            </tr>
          </tbody>
        </table>
      </template>

      <!-- ⑤ 추적 위성에 가까운 위성 -->
      <template v-else>
        <table class="table">
          <caption>
            {{
              t('proximity.caption', { name: satellite.name })
            }}
          </caption>
          <thead>
            <tr>
              <th scope="col">{{ t('overflight.name') }}</th>
              <th scope="col">{{ t('proximity.distance') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in nearest" :key="row.satellite.noradId">
              <th scope="row" :class="{ table__mil: row.satellite.category === 'military' }">{{ row.satellite.name }}</th>
              <td>{{ formatNumber(row.km) }} km</td>
            </tr>
          </tbody>
        </table>
        <p class="panels__note">{{ t('proximity.note') }}</p>
      </template>
    </div>
  </div>
</template>

<style scoped>
/* 탭 다섯 개가 좁은 패널에서 잘리지 않게 최소 폭과 여백을 줄입니다(:deep으로 Quasar 탭 안쪽에 적용). */
.panels__tabs :deep(.q-tab) {
  min-width: 0;
  padding: 0 0.375rem;
}

/* 패널: 탭은 위에 고정, 내용은 남는 높이를 채움 */
.panels {
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex: 1;
}

/* 탭 줄 */
.panels__tabs {
  flex: none;
  border-bottom: 1px solid var(--line);
  color: var(--ink);
}

/* 고른 탭: 색 뒤집기 */
.panels__tabs :deep(.q-tab--active) {
  color: var(--paper);
  background: var(--ink);
}

/* 내용 영역: 넘치면 안에서 스크롤 */
.panels__body {
  flex: 1;
  min-height: 12rem;
  overflow-y: auto;
}

/* 안내 문구 */
.panels__note {
  margin: 0;
  padding: 1rem;
  color: var(--muted);
  font-size: 0.8125rem;
  line-height: 1.5;
}

/* 상공 위성 수 요약 */
.panels__stats {
  display: flex;
  gap: 1rem;
  margin: 0;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--line);
  font: 600 1rem var(--font-mono);
}

/* 군사 위성 수는 경고색 */
.panels__mil {
  color: var(--alert);
}

/* "맨눈 관측" 표시(작은 테두리 글자) */
.panels__visible {
  margin-left: 0.375rem;
  padding: 0 0.25rem;
  border: 1px solid var(--signal-text);
  color: var(--signal-text);
  font-size: 0.625rem;
  white-space: nowrap;
}

/* 최고 고도각 칸: 표시가 길면 다음 줄로 넘깁니다(표가 패널 밖으로 밀리지 않게). 표시 자체는 한 덩어리입니다(.panels__visible의 nowrap). */
.table tbody td.panels__max {
  white-space: normal;
}

/* 맨눈으로는 어두운 통과(쌍안경): 눈에 덜 띄게 */
.panels__visible--faint {
  border-color: var(--line-strong);
  color: var(--muted);
}

/* 내보내기 단추 줄 */
.panels__actions {
  padding: 0.25rem 1rem 0.75rem;
  border-top: 1px solid var(--line);
}
</style>
