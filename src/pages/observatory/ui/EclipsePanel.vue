<script setup lang="ts">
// 일식·월식 패널입니다. 왼쪽에 종류·보임 정도·시각 정보와 시각 슬라이더, 오른쪽에 접안렌즈(망원경) 화면을 보여 줍니다.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { useObserver } from '@/entities/observer'
import { eyepieceScene, type EclipseWindow } from '@/entities/sky'
import { formatUtc, MINUTE_MS } from '@/shared/lib'

import { describePeakOffset } from '../lib/peak-offset'
import EyepieceView from './EyepieceView.vue'

// eclipse: 이 관측지 기준의 식 정보, date: 지금 보고 있는 시각
const { eclipse, date } = defineProps<{ eclipse: EclipseWindow; date: Date }>()
// defineModel: 부모와 값을 주고받는 v-model을 한 줄로 만듭니다(부모는 v-model:offset으로 연결).
// offset은 절정에서 몇 분 떨어져 있는지입니다. 값을 바꾸면 부모에게 자동으로 알려집니다.
const offset = defineModel<number>('offset', { required: true })

// 슬라이더 한 칸: 5분
const STEP_MINUTES = 5
const { t } = useI18n()
const observer = useObserver()

// 접안렌즈에 그릴 원판들(해·달·그림자)
const scene = computed(() => eyepieceScene(eclipse.id, date, observer.site))
// 슬라이더의 양 끝: 식의 시작·끝을 절정 기준 분으로 바꾸고, 범위 밖으로 나가지 않도록 5분 단위로 "안쪽"에 맞춥니다.
// (시작은 올림 ceil, 끝은 내림 floor)
const minMinutes = computed(() => Math.ceil((eclipse.start.getTime() - eclipse.peak.getTime()) / MINUTE_MS / STEP_MINUTES) * STEP_MINUTES)
const maxMinutes = computed(() => Math.floor((eclipse.end.getTime() - eclipse.peak.getTime()) / MINUTE_MS / STEP_MINUTES) * STEP_MINUTES)
// 정보 줄들. 가림 비율은 해당할 때만 넣습니다(...로 배열을 펼쳐, 없으면 빈 배열이 펼쳐져 아무것도 들어가지 않음).
const rows = computed(() => [
  { key: 'start', value: formatUtc(eclipse.start, true) },
  { key: 'peak', value: formatUtc(eclipse.peak, true) },
  { key: 'end', value: formatUtc(eclipse.end, true) },
  { key: 'peakAltitude', value: `${eclipse.peakAltitude.toFixed(1)}°` },
  ...(eclipse.obscuration === null ? [] : [{ key: 'obscuration', value: `${Math.round(eclipse.obscuration * 100)}%` }]),
])

// 슬라이더 값의 설명("절정 0:30 전" 등)
const offsetLabel = computed(() => describePeakOffset(offset.value, t))
</script>

<template>
  <div class="eclipse">
    <div class="eclipse__info">
      <p class="eclipse__kind">{{ t(`event.names.${eclipse.id}`) }} · {{ t(`event.kinds.${eclipse.kind}`) }}</p>
      <!-- 보임 정도에 따라 클래스(색)가 달라집니다. 글자로도 적혀 있어 색만으로 전하지 않습니다. -->
      <p class="eclipse__badge" :class="`eclipse__badge--${eclipse.visibility}`">
        {{ t(`observatory.eclipse.visibility.${eclipse.visibility}`) }}
      </p>
      <dl class="eclipse__rows">
        <div v-for="row in rows" :key="row.key" class="eclipse__row">
          <dt>{{ t(`observatory.eclipse.${row.key}`) }}</dt>
          <dd>{{ row.value }}</dd>
        </div>
      </dl>
      <div class="eclipse__slider">
        <!-- 눈에 보이는 설명 줄은 낭독기에서 숨기고, 슬라이더 자체에 이름(aria-label)과 값 설명(aria-valuetext)을 줍니다. -->
        <p class="label-mono" aria-hidden="true">{{ t('observatory.eclipse.slider') }} · {{ offsetLabel }} · {{ formatUtc(date, true) }}</p>
        <q-slider
          v-model="offset"
          :min="minMinutes"
          :max="maxMinutes"
          :step="STEP_MINUTES"
          color="primary"
          :aria-label="t('observatory.eclipse.slider')"
          :aria-valuetext="offsetLabel"
        />
      </div>
    </div>
    <EyepieceView :id="eclipse.id" :scene="scene" />
  </div>
</template>

<style scoped>
/* 정보(왼쪽)와 접안렌즈(오른쪽) 두 칸 */
.eclipse {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 2rem;
  padding: 1.5rem;
}

/* 식의 이름과 종류 */
.eclipse__kind {
  margin: 0;
  font: 800 clamp(1.5rem, 2.6vw, 2.25rem) / 1.15 var(--font-display);
}

/* 보임 정도 표시(테두리는 글자색을 따름) */
.eclipse__badge {
  display: inline-block;
  margin: 0.75rem 0 1.25rem;
  padding: 0.25rem 0.625rem;
  border: 1px solid currentcolor;
  font: 600 0.8125rem var(--font-mono);
}

/* 내내 보임: 신호색 */
.eclipse__badge--visible {
  color: var(--signal-text);
}

/* 일부만 보임: 경고색(상태 값에서 온 이름이라 camelCase) */
.eclipse__badge--partlyVisible {
  color: var(--alert);
}

/* 안 보임: 흐리게 */
.eclipse__badge--notVisible {
  color: var(--muted);
}

/* dl의 기본 여백 지우기 */
.eclipse__rows {
  margin: 0;
}

/* 정보 한 줄: 이름은 왼쪽, 값은 오른쪽 */
.eclipse__row {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding-block: 0.5rem;
  border-top: 1px solid var(--line);
  font: 500 0.875rem var(--font-mono);
}

/* 이름 */
.eclipse__row dt {
  color: var(--muted);
}

/* 값(같은 폭 숫자) */
.eclipse__row dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
}

/* 슬라이더 영역 */
.eclipse__slider {
  margin-top: 1.5rem;
}

/* 좁은 화면: 위아래로 쌓습니다. */
@media (width <= 860px) {
  .eclipse {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
