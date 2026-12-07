<script setup lang="ts">
// 화면 가장자리의 테두리와 아래 띠입니다. 띠에는 모션 켜고 끄기, 진행 막대와 "다음" 단추, 관제 화면으로 가는 링크가 있습니다.
import { symSharpArrowOutward, symSharpPause, symSharpPlayArrow } from '@quasar/extras/material-symbols-sharp'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { ROUTES } from '@/shared/config'
import { useMotionPreference } from '@/shared/motion'

import { CHAPTERS } from '../lib/chapters'

// active: 지금 장의 순번
const { active } = defineProps<{ active: number }>()
// next: 다음 장으로 넘겨 달라는 요청
const emit = defineEmits<{ next: [] }>()

const { t } = useI18n()
const { enabled, toggle } = useMotionPreference()

// 마지막 장인지
const last = computed(() => active === CHAPTERS.length - 1)
// 띠 가운데 칸에 차오르는 진행 막대의 폭(첫 장 0% → 마지막 장 100%)
const progress = computed(() => `${(active / (CHAPTERS.length - 1)) * 100}%`)
</script>

<template>
  <div class="hud">
    <div class="hud__frame" aria-hidden="true" />
    <div class="hud__bar">
      <!-- 왼쪽 칸: 모션 켜고 끄기. 마지막 장에서는 사이트 이름을 대신 보입니다. -->
      <button v-if="!last" type="button" class="hud__cell hud__cell--start" :aria-pressed="!enabled" @click="toggle">
        <q-icon :name="enabled ? symSharpPause : symSharpPlayArrow" size="0.875rem" aria-hidden="true" />
        <span class="hud__label">{{ enabled ? t('earth.bar.motionOn') : t('earth.bar.motionOff') }}</span>
      </button>
      <p v-else class="hud__cell hud__cell--start hud__site">{{ t('earth.bar.site') }}</p>

      <!-- 가운데 칸: 진행 막대 + (첫 장) 스크롤 안내 + 다음 단추(마지막 장에서는 처음으로) -->
      <div class="hud__center">
        <span class="hud__progress" :style="{ width: progress }" aria-hidden="true" />
        <span v-if="active === 0" class="hud__scroll" aria-hidden="true"><i class="hud__chevrons" />{{ t('earth.bar.scroll') }}</span>
        <button type="button" class="hud__next" @click="emit('next')">
          {{ last ? t('earth.bar.prev') : t('earth.bar.next') }}
          <span class="hud__next-mark" :class="{ 'hud__next-mark--back': last }" aria-hidden="true" />
        </button>
      </div>

      <!-- 오른쪽 칸: 관제 화면으로 -->
      <RouterLink :to="ROUTES.control" class="hud__cell hud__cell--end">
        <span class="hud__label">{{ t('earth.bar.connect') }}</span>
        <q-icon :name="symSharpArrowOutward" size="1rem" aria-hidden="true" />
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
/* 화면에 붙어 따라오는 층(sticky). 높이만큼 아래 여백을 음수로 주어(margin-bottom: -100svh) 문서 길이를 늘리지 않고 겹칩니다. */
.hud {
  position: sticky;
  top: 0;
  z-index: 3;
  height: 100svh;
  margin-bottom: -100svh;
  pointer-events: none;
}

/* 모서리를 깎은 1px 테두리. 바깥 팔각형에서 1px 안쪽 팔각형을 뺀 모양을 clip-path(evenodd)로 만들어 선만 남깁니다. */
.hud__frame {
  position: absolute;
  inset: var(--frame-top) var(--frame) var(--frame);
  background: var(--earth-line);
  clip-path: polygon(
    evenodd,
    var(--bevel) 0,
    calc(100% - var(--bevel)) 0,
    100% var(--bevel),
    100% calc(100% - var(--bevel)),
    calc(100% - var(--bevel)) 100%,
    var(--bevel) 100%,
    0 calc(100% - var(--bevel)),
    0 var(--bevel),
    var(--bevel) 0,
    var(--bevel) 1px,
    calc(var(--bevel) + 0.4px) 1px,
    1px calc(var(--bevel) + 0.4px),
    1px calc(100% - var(--bevel) - 0.4px),
    calc(var(--bevel) + 0.4px) calc(100% - 1px),
    calc(100% - var(--bevel) - 0.4px) calc(100% - 1px),
    calc(100% - 1px) calc(100% - var(--bevel) - 0.4px),
    calc(100% - 1px) calc(var(--bevel) + 0.4px),
    calc(100% - var(--bevel) - 0.4px) 1px,
    var(--bevel) 1px
  );
}

/* 아래 띠: 왼쪽 칸 | 가운데(남는 폭) | 오른쪽 칸 */
.hud__bar {
  position: absolute;
  left: var(--frame);
  right: var(--frame);
  bottom: var(--frame);
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  height: var(--bar);
  border-top: 1px solid var(--earth-line);
  color: var(--earth-ink);
  font: 400 calc(11 * var(--u)) / 1.3 var(--earth-mono);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  pointer-events: auto;
}

/* 칸 공통(단추·링크의 기본 모양을 지우고 띠의 글자 모양을 물려받음) */
.hud__cell {
  display: inline-flex;
  align-items: center;
  gap: calc(12 * var(--u));
  margin: 0;
  padding: 0 calc(32 * var(--u));
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  text-decoration: none;
  cursor: pointer;
}

/* 왼쪽 칸: 깎인 모서리만큼 안으로 들이고 오른쪽에 선 */
.hud__cell--start {
  padding-left: calc(var(--bevel) + 10 * var(--u));
  border-right: 1px solid var(--earth-line);
}

/* 오른쪽 칸: 왼쪽에 선 */
.hud__cell--end {
  padding-right: calc(var(--bevel) + 10 * var(--u));
  border-left: 1px solid var(--earth-line);
}

/* 사이트 이름(누를 수 없음) */
.hud__site {
  font-family: var(--earth-sans);
  font-weight: 700;
  letter-spacing: 0.12em;
  cursor: default;
}

/* 가운데 칸 */
.hud__center {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

/* 진행 막대: 폭이 1초에 걸쳐 바뀝니다. */
.hud__progress {
  position: absolute;
  inset: 0 auto 0 0;
  background: rgb(213 224 255 / 5%);
  transition: width 1s cubic-bezier(0, 0, 0.2, 1);
}

/* 스크롤 안내 */
.hud__scroll {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: calc(12 * var(--u));
}

/* 아래를 가리키는 두 겹 꺾쇠(clip-path로 그림) */
.hud__chevrons {
  width: 6px;
  height: 8px;
  background: currentcolor;
  clip-path: polygon(0 0, 50% 30%, 100% 0, 100% 20%, 50% 50%, 0 20%, 0 50%, 50% 80%, 100% 50%, 100% 70%, 50% 100%, 0 70%);
}

/* "다음" 단추: 넓은 화면에서는 숨기고(스크롤 안내만) 좁은 화면에서 보입니다. */
.hud__next {
  display: none;
  position: relative;
  align-items: center;
  gap: calc(12 * var(--u));
  padding: 0 1rem;
  height: 100%;
  border: 0;
  background: none;
  color: inherit;
  font: 700 calc(11 * var(--u)) / 1 var(--earth-sans);
  letter-spacing: 0.16em;
  text-transform: uppercase;
  cursor: pointer;
}

/* 단추 옆의 두 겹 화살표 */
.hud__next-mark {
  width: 9px;
  height: 7px;
  background: currentcolor;
  clip-path: polygon(0 0, 45% 50%, 0 100%, 0 0, 55% 0, 100% 50%, 55% 100%, 55% 0);
}

/* 마지막 장에서는 화살표를 좌우로 뒤집습니다. */
.hud__next-mark--back {
  transform: scaleX(-1);
}

/* 좁은 화면: 스크롤 안내 대신 "다음" 단추를 보이고, 양쪽 칸은 아이콘만 남깁니다(이름은 화면에서만 숨겨 낭독기에 남김). */
@media (width <= 767px) {
  .hud__scroll {
    display: none;
  }

  .hud__label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .hud__next {
    display: inline-flex;
  }

  .hud__cell {
    padding: 0 calc(26 * var(--u));
  }

  .hud__site {
    display: none;
  }
}
</style>
