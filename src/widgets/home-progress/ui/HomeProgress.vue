<script setup lang="ts">
// 홈 화면 아래에 떠 있는 진행 표시입니다. 구역마다 칸이 있고, 스크롤한 만큼 칸이 차오릅니다. 칸을 누르면 그 구역으로 이동합니다.
import { useEventListener } from '@vueuse/core'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { goToSection } from '@/shared/motion'

import { readProgress } from '../lib/progress'

// 진행 표시의 한 칸. <script setup> 안에서 export한 타입은 다른 파일에서 가져다 쓸 수 있습니다
// (예전처럼 타입을 내보내려고 <script> 블록을 하나 더 둘 필요가 없습니다).
export interface HomeStop {
  // 구역 요소의 id
  id: string
  // 칸에 보일 이름
  label: string
}

const { stops } = defineProps<{ stops: HomeStop[] }>()

const { t } = useI18n()
// 지금 진행 상태(칸마다 채움 정도, 현재 구역)
const state = ref(readProgress(0, []))
// 어느 구역 안에 있을 때만 진행 표시를 보입니다(첫 화면과 푸터에서는 숨김).
const shown = computed(() => state.value.active >= 0)
// 예약한 프레임 번호(0이면 예약 없음)
let frame = 0

// 구역들의 위치를 재서 진행 상태를 계산합니다.
function measure(): void {
  frame = 0
  const boxes = stops.map(({ id }) => {
    const box = document.getElementById(id)?.getBoundingClientRect()
    return { top: box?.top ?? 0, height: box?.height ?? 0 }
  })
  // 기준선은 화면 세로 가운데입니다.
  state.value = readProgress(window.innerHeight / 2, boxes)
}

// [성능] 스크롤 이벤트는 한 프레임에 여러 번 올 수 있습니다. 위치 재기는 프레임당 한 번만 하도록 예약합니다(이미 예약돼 있으면 건너뜀).
function schedule(): void {
  if (!frame) frame = requestAnimationFrame(measure)
}

// passive: true → "이 핸들러는 스크롤을 막지 않는다"고 알려 브라우저가 기다리지 않고 바로 스크롤하게 합니다.
useEventListener(window, 'scroll', schedule, { passive: true })
useEventListener(window, 'resize', schedule, { passive: true })
onMounted(schedule)
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<template>
  <nav class="progress scope-dark" :class="{ 'progress--shown': shown }" :aria-label="t('home.progressLabel')">
    <ol class="progress__list">
      <li
        v-for="(stop, index) in stops"
        :key="stop.id"
        class="progress__item"
        :class="{ 'progress__item--active': state.active === index }"
      >
        <!-- 진짜 링크(#id)지만, 누르면 부드러운 스크롤과 초점 이동을 직접 처리합니다(@click.prevent).
             aria-current="location": 화면 낭독기에 "지금 여기"임을 알립니다. -->
        <a
          class="progress__link"
          :href="`#${stop.id}`"
          :aria-current="state.active === index ? 'location' : undefined"
          @click.prevent="goToSection(stop.id)"
        >
          <span class="progress__num" aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span>
          <span class="progress__label">{{ stop.label }}</span>
          <!-- 채워진 부분만 글자색이 뒤집히도록, 같은 내용을 색만 바꿔 위에 겹치고 CSS(clip-path)로 채운 만큼만 보이게 자릅니다.
               :style의 --fill은 CSS 변수로 값을 넘기는 방법입니다. -->
          <span class="progress__fill" aria-hidden="true" :style="{ '--fill': state.fills[index] ?? 0 }">
            <span class="progress__num">{{ String(index + 1).padStart(2, '0') }}</span>
            <span class="progress__label">{{ stop.label }}</span>
          </span>
        </a>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
/* 진행 표시: 화면 아래 가운데에 고정. 평소에는 투명하고 살짝 내려가 있으며 누를 수도 없습니다. */
.progress {
  position: fixed;
  z-index: 40;
  bottom: max(0.875rem, env(safe-area-inset-bottom));
  left: 50%;
  width: min(100vw - 2 * var(--margin), 50rem);
  padding: 2px;
  background: #000;
  border: 1px solid var(--line-strong);
  opacity: 0;
  pointer-events: none;
  transform: translate(-50%, 1rem);
  transition:
    opacity 0.3s ease,
    transform 0.5s var(--ease-out);
}

/* 구역 안에 있을 때 나타납니다. 첫 화면과 푸터에서는 숨기지만, 키보드 초점이 들어오면(:focus-within) 바로 보입니다. */
.progress--shown,
.progress:focus-within {
  opacity: 1;
  pointer-events: auto;
  transform: translate(-50%, 0);
}

/* 칸들을 가로로 */
.progress__list {
  display: flex;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* 칸 하나: 모두 같은 폭으로 나눠 갖습니다(flex: 1 1 0). */
.progress__item {
  flex: 1 1 0;
  min-width: 0;
  transition: flex-grow 0.5s var(--ease-out);
}

/* 칸 안의 링크 */
.progress__link {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2rem;
  padding: 0 0.625rem;
  overflow: hidden;
  background: #1a1a1e;
  color: #fff;
  font: 500 0.75rem var(--font-mono);
  text-decoration: none;
  white-space: nowrap;
}

/* 호버 */
.progress__link:hover {
  background: #2a2a30;
}

/* 채움 층: 링크 위에 똑같이 겹치고, 오른쪽을 (1 − 채움)만큼 잘라 냅니다(clip-path). */
.progress__fill {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0 0.625rem;
  background: var(--signal);
  color: var(--on-signal);
  clip-path: inset(0 calc((1 - var(--fill)) * 100%) 0 0);
}

/* 번호는 줄어들지 않게 */
.progress__num {
  flex: none;
}

/* 좁은 화면: 현재 구역만 넓히고 이름을 펼칩니다. 다른 구역의 이름은 화면에서만 숨겨 링크 이름으로 남깁니다. */
@media (width <= 719px) {
  .progress__link {
    min-height: 2.25rem;
    justify-content: center;
    padding: 0 0.25rem;
  }

  .progress__fill {
    justify-content: center;
    padding: 0 0.25rem;
  }

  .progress__item--active {
    flex-grow: 3;
  }

  .progress__item:not(.progress__item--active) .progress__label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
}
</style>
