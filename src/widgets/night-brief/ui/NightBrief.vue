<script setup lang="ts">
// 오늘 밤 요약: 달의 모양과 밝기, 일몰·박명·일출·월출·월몰 시각을 보여 줍니다.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { useObserver } from '@/entities/observer'
import { moonInfo, nightBrief } from '@/entities/sky'
import { formatUtc, MINUTE_MS } from '@/shared/lib'

// date: 기준 시각(관측 화면의 시각 슬라이더 값)
const { date } = defineProps<{ date: Date }>()

const { t } = useI18n()
const observer = useObserver()

// 다시 계산하는 간격: 10분
const BUCKET_MS = 10 * MINUTE_MS
// [성능] 시각이 조금 움직여도 10분 단위 값이 바뀔 때만 다시 계산합니다(뜨고 지는 시각 찾기는 비싼 계산).
const bucket = computed(() => Math.floor(date.getTime() / BUCKET_MS) * BUCKET_MS)
const brief = computed(() => nightBrief(new Date(bucket.value), observer.site))
const moon = computed(() => moonInfo(new Date(bucket.value)))

// 타일로 보여 줄 시각들. key는 번역 키(observatory.<key>)로도 씁니다.
const rows = computed(() => [
  { key: 'sunset', value: brief.value.sunset },
  { key: 'dusk', value: brief.value.duskAstronomical },
  { key: 'dawn', value: brief.value.dawnAstronomical },
  { key: 'sunrise', value: brief.value.sunrise },
  { key: 'moonrise', value: brief.value.moonrise },
  { key: 'moonset', value: brief.value.moonset },
])

// 달의 밝은 면을 SVG 경로로 그립니다. 위상각 0°는 삭(안 보임), 180°는 보름입니다.
// 밝은 면은 "바깥쪽 반원 + 안쪽 타원 호"로 만듭니다. 타원의 가로 반지름이 위상에 따라 달라집니다.
const moonPath = computed(() => {
  const angle = (moon.value.phaseAngle * Math.PI) / 180
  // 차오르는 중인지(삭 → 보름)
  const waxing = moon.value.phaseAngle < 180
  // 명암 경계선(타원)의 가로 반지름: 반달일 때 0(직선), 삭·보름일 때 50(원)
  const terminator = Math.abs(Math.cos(angle)) * 50
  // 반달보다 볼록한지
  const gibbous = moon.value.phaseAngle > 90 && moon.value.phaseAngle < 270
  // 차오를 때는 오른쪽이 밝습니다(북반구 기준). SVG 호의 sweep 값(0/1)으로 그리는 방향을 정합니다.
  const outer = waxing ? 1 : 0
  const inner = gibbous === waxing ? 1 : 0
  // M: 맨 위에서 시작 → A: 바깥 반원으로 맨 아래까지 → A: 경계선 타원으로 다시 맨 위까지 → Z: 닫기
  return `M50 0 A50 50 0 0 ${outer} 50 100 A${terminator} 50 0 0 ${inner} 50 0Z`
})
</script>

<template>
  <div class="brief">
    <div class="brief__moon">
      <!-- 달 그림: 어두운 원 위에 밝은 면을 덮습니다. 정보는 옆의 글이 전하므로 낭독기에서 숨깁니다. -->
      <svg viewBox="0 0 100 100" class="brief__moon-art" aria-hidden="true">
        <circle cx="50" cy="50" r="50" fill="var(--raised)" stroke="var(--line-strong)" />
        <path :d="moonPath" fill="var(--ink)" />
      </svg>
      <div>
        <p class="label-mono brief__label">{{ t('observatory.moon') }}</p>
        <p class="brief__phase">{{ t(`moonPhases.${moon.phaseKey}`) }}</p>
        <p class="brief__illum">{{ t('observatory.illumination', { n: Math.round(moon.illumination * 100) }) }}</p>
      </div>
    </div>
    <ul class="brief__tiles">
      <li v-for="row in rows" :key="row.key" class="brief__tile">
        <span class="label-mono">{{ t(`observatory.${row.key}`) }}</span>
        <!-- "HH:MM:SSZ"에서 앞 5글자(HH:MM)만 쓰고 Z를 붙입니다. 그 현상이 없으면 줄표 -->
        <span class="brief__time">{{ row.value ? formatUtc(row.value).slice(0, 5) + 'Z' : '—' }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
/* 좁은 화면: 달과 시각 타일을 위아래로 */
.brief {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  border-top: 1px solid var(--line);
}

/* 넓은 화면: 달(왼쪽) + 타일(오른쪽 2배 폭) */
@media (width >= 720px) {
  .brief {
    grid-template-columns: minmax(16rem, 1fr) 2fr;
  }
}

/* 달 그림과 설명을 한 줄로 */
.brief__moon {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  border-bottom: 1px solid var(--line);
}

/* 달 그림 크기(줄어들지 않게) */
.brief__moon-art {
  flex: none;
  width: 5.5rem;
  height: 5.5rem;
}

/* 글자들의 기본 여백 지우기 */
.brief__label,
.brief__phase,
.brief__illum {
  margin: 0;
}

/* 위상 이름(큰 글자) */
.brief__phase {
  font-size: 1.375rem;
  font-weight: 800;
  line-height: 1.2;
}

/* 밝기 비율 */
.brief__illum {
  font: 500 0.8125rem var(--font-mono);
}

/* 시각 타일 격자: 칸 폭 9rem 이상으로 자동 맞춤(auto-fit) */
.brief__tiles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
  margin: 0;
  padding: 0;
  list-style: none;
}

/* 타일 하나: 이름은 위, 시각은 아래 */
.brief__tile {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1rem;
  border-bottom: 1px solid var(--line);
  border-left: 1px solid var(--line);
  transition:
    background-color 0.2s ease,
    color 0.2s ease;
}

/* 호버하면 색 뒤집기 */
.brief__tile:hover {
  background: var(--ink);
  color: var(--paper);
}

/* 뒤집힌 타일 안의 작은 글자도 같은 색으로 */
.brief__tile:hover .label-mono {
  color: inherit;
}

/* 시각(큰 고정폭 숫자) */
.brief__time {
  font: 600 clamp(1.25rem, 1.9vw, 1.875rem) var(--font-mono);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
</style>
