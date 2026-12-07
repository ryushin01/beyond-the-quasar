<script setup lang="ts">
// 첫 방문 때 한 번 보이는 로딩 화면입니다. 숫자가 000에서 100까지 오른 뒤, 격자 칸이 가운데부터 사라지며 본 화면이 드러납니다.
import { onMounted, ref } from 'vue'

import { EASE, gsap, introDone, useMotionPreference } from '@/shared/motion'

// "이번 방문에서 이미 봤음"을 적어 두는 키. sessionStorage는 탭을 닫으면 지워집니다.
const STORAGE_KEY = 'btq:intro-seen'
// 격자의 칸 수(가로 12 × 세로 7). CSS의 grid-template과 맞춰야 합니다.
const COLUMNS = 12
const ROWS = 7

const { enabled } = useMotionPreference()
// 로딩 화면을 그릴지
const visible = ref(false)
// 화면에 보일 세 자리 숫자
const count = ref('000')

// 이번 방문에서 이미 봤는지. 저장소를 못 쓰는 환경이면 "봤다"고 쳐서 매번 재생되지 않게 합니다.
function alreadySeen(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return true
  }
}

onMounted(() => {
  // 모션이 꺼져 있거나 이미 봤으면 건너뛰고, 곧바로 "인트로 끝남"을 알립니다(홈 첫 화면이 이 신호를 기다림).
  if (!enabled.value || alreadySeen()) {
    introDone.value = true
    return
  }
  visible.value = true
  // visible이 참이 되어 요소가 그려진 다음 프레임에 연출을 시작합니다.
  requestAnimationFrame(() => {
    // GSAP이 0 → 100으로 바꿔 줄 숫자
    const state = { value: 0 }
    gsap
      .timeline({
        // 다 끝나면 로딩 화면을 치우고 "봤음"을 적어 둡니다.
        onComplete: () => {
          visible.value = false
          try {
            sessionStorage.setItem(STORAGE_KEY, '1')
          } catch {
            // 저장하지 못해도 다음에 한 번 더 재생될 뿐이라 넘어갑니다.
          }
        },
      })
      // ① 숫자가 1.3초 동안 100까지 오릅니다.
      .to(state, {
        value: 100,
        duration: 1.3,
        ease: 'power2.inOut',
        onUpdate: () => (count.value = String(Math.round(state.value)).padStart(3, '0')),
      })
      // 같은 시각(0초)에 파란 점이 커집니다.
      .from('.loader__dot', { scale: 0, duration: 1.3, ease: 'power2.inOut' }, 0)
      // ② 숫자와 점이 사라지고
      .to('.loader__label', { opacity: 0, duration: 0.2 })
      // ③ 이 시점에 "인트로 끝남"을 알려, 칸이 걷히는 동안 홈 제목이 올라오기 시작합니다.
      .call(() => {
        introDone.value = true
      })
      // ④ 격자 칸이 가운데부터 바깥으로 차례로 사라집니다(grid: 행·열 수를 알려 주면 2차원 거리로 순서를 정함).
      .to('.loader__cell', {
        autoAlpha: 0,
        duration: 0.32,
        ease: EASE.soft,
        stagger: { grid: [ROWS, COLUMNS], from: 'center', amount: 0.6 },
      })
  })
})
</script>

<template>
  <div v-if="visible" class="loader" aria-hidden="true">
    <!-- 장식 화면이라 낭독기에서 숨깁니다(aria-hidden). v-if라 재생할 때만 DOM에 생깁니다. -->
    <div class="loader__grid">
      <span v-for="index in COLUMNS * ROWS" :key="index" class="loader__cell" />
    </div>
    <div class="loader__label">
      <span class="loader__dot" />
      <span class="loader__count">{{ count }}</span>
    </div>
  </div>
</template>

<style scoped>
/* 화면 전체를 덮는 맨 위 층. 마우스 조작은 통과시킵니다. */
.loader {
  position: fixed;
  inset: 0;
  z-index: 150;
  pointer-events: none;
}

/* 12 × 7 격자 */
.loader__grid {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  grid-template-rows: repeat(7, 1fr);
  width: 100%;
  height: 100%;
}

/* 격자 칸: 바탕색으로 화면을 가립니다. 칸 사이에 틈이 보이지 않게 같은 색 outline으로 1px 겹치고, 안쪽에 옅은 선을 그립니다. */
.loader__cell {
  background: var(--paper);
  outline: 1px solid var(--paper);
  box-shadow: inset 0 0 0 0.5px var(--line);
}

/* 가운데 묶음: 점과 숫자를 같은 자리에 겹칩니다. */
.loader__label {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
}

/* 파란 점(grid-area 1 / 1: 격자의 같은 칸에 놓아 숫자와 겹침) */
.loader__dot {
  grid-area: 1 / 1;
  width: min(40vw, 18rem);
  aspect-ratio: 1;
  border-radius: 50%;
  background: var(--signal);
}

/* 숫자. mix-blend-mode: difference → 아래 색과 반전되어 점 위에서도 밖에서도 잘 보입니다. */
.loader__count {
  grid-area: 1 / 1;
  color: var(--ink);
  font: 500 clamp(2rem, 6vw, 4rem) var(--font-mono);
  font-variant-numeric: tabular-nums;
  mix-blend-mode: difference;
}
</style>
