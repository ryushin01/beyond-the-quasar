<script setup lang="ts">
// 임무 시계를 조작하는 단추 묶음입니다: 일시 정지, 배속(1×·60×·600×), 실시간으로 돌아가기.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { useMissionClock, WARP_RATES } from '@/entities/clock'
import { formatUtc } from '@/shared/lib'

const { t } = useI18n()
// Pinia 스토어는 .value 없이 바로 읽습니다(clock.now, clock.rate …).
const clock = useMissionClock()
// 화면에 보일 임무 시각(날짜 포함 UTC)
const stamp = computed(() => formatUtc(clock.now, true))
</script>

<template>
  <div class="time" role="group" :aria-label="t('time.controls')">
    <!-- role="group" + aria-label(위): 단추 묶음에 이름을 붙입니다. -->
    <p class="time__stamp">
      <!-- 실시간이면 "LIVE", 배속·정지 중이면 "SIM"(경고색) -->
      <span class="time__state" :class="{ 'time__state--sim': !clock.isLive }">{{
        clock.isLive ? t('time.isLive') : t('time.simulated')
      }}</span>
      <!-- <time datetime>: 기계가 읽을 수 있는 시각을 함께 적습니다. -->
      <time :datetime="clock.now.toISOString()">{{ stamp }}</time>
    </p>
    <div class="time__buttons">
      <button type="button" class="time__btn" @click="clock.togglePaused()">{{ clock.paused ? t('time.play') : t('time.pause') }}</button>
      <!-- 배속 단추: 지금 배속이고 멈추지 않았을 때 눌린 상태(aria-pressed)입니다. -->
      <button
        v-for="rate in WARP_RATES"
        :key="rate"
        type="button"
        class="time__btn time__btn--rate"
        :aria-pressed="clock.rate === rate && !clock.paused"
        :aria-label="`${t('time.rate')} ${rate}×`"
        @click="clock.setRate(rate)"
      >
        {{ rate }}×
      </button>
      <!-- 이미 실시간이면 누를 필요가 없어 꺼 둡니다. -->
      <button type="button" class="time__btn" :disabled="clock.isLive" @click="clock.reset()">{{ t('time.live') }}</button>
    </div>
  </div>
</template>

<style scoped>
/* 시각은 왼쪽, 단추는 오른쪽. 좁으면 줄바꿈 */
.time {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1rem;
}

/* 시각 줄: 숫자 폭을 고정해(tabular-nums) 초가 바뀌어도 흔들리지 않게 */
.time__stamp {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  margin: 0;
  font: 500 0.8125rem var(--font-mono);
  font-variant-numeric: tabular-nums;
}

/* 상태 표시(LIVE) */
.time__state {
  padding: 0 0.375rem;
  background: var(--signal);
  color: var(--on-signal);
  font-size: 0.6875rem;
}

/* 시뮬레이션 중이면 경고색 */
.time__state--sim {
  background: var(--alert);
  color: #000;
}

/* 단추 묶음 */
.time__buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}

/* 단추 공통 */
.time__btn {
  min-height: 2.25rem;
  padding: 0 0.625rem;
  background: transparent;
  border: 1px solid var(--line-strong);
  color: var(--ink);
  font: 500 0.75rem var(--font-sans);
  cursor: pointer;
}

/* 배속 단추는 고정폭 글꼴 */
.time__btn--rate {
  font-family: var(--font-mono);
}

/* 꺼진 단추 */
.time__btn:disabled {
  color: var(--muted);
  cursor: default;
}

/* 호버 */
.time__btn:hover:not(:disabled) {
  border-color: var(--ink);
}

/* 눌린 배속 단추: 색 뒤집기 */
.time__btn[aria-pressed='true'] {
  background: var(--ink);
  color: var(--paper);
}
</style>
