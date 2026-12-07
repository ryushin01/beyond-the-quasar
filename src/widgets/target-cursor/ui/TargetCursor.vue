<script setup lang="ts">
// 마우스를 따라다니는 조준 표시입니다. 시스템 커서를 없애지 않고 그 위에 덧붙이는 장식이며, 누를 수 있는 요소 위에서는 모양이 바뀝니다.
import { onMounted, onWatcherCleanup, ref, useTemplateRef, watch } from 'vue'

import { gsap, useMotionPreference } from '@/shared/motion'

const { enabled } = useMotionPreference()
const root = useTemplateRef<HTMLElement>('root')
// 표시 옆에 보일 좌표 글자(예: 0512 0384)
const readout = ref('')
// 표시를 x·y로 부드럽게 옮기는 함수들(아래에서 만듦)
let moveX: ((value: number) => void) | undefined
let moveY: ((value: number) => void) | undefined

// "누를 수 있는 요소"로 볼 선택자
const INTERACTIVE = 'a, button, [role="button"], [role="tab"], input, select, textarea, canvas'

// 마우스가 움직일 때
function onMove(event: PointerEvent): void {
  // 터치·펜에는 반응하지 않습니다.
  if (event.pointerType !== 'mouse' || !root.value) return
  // 처음 움직인 순간에는 미끄러져 오지 않고 그 자리에 바로 나타나게 합니다(data-ready가 붙으면 CSS가 보이게 함).
  if (root.value.dataset.ready !== '1') {
    root.value.dataset.ready = '1'
    gsap.set(root.value, { x: event.clientX, y: event.clientY })
  }
  moveX?.(event.clientX)
  moveY?.(event.clientY)
  // 좌표를 네 자리로 맞춰 적습니다.
  readout.value = `${String(Math.round(event.clientX)).padStart(4, '0')} ${String(Math.round(event.clientY)).padStart(4, '0')}`
  // 마우스 아래 요소(또는 그 조상)가 누를 수 있는 것이면 "조준 잠금" 모양으로 바꿉니다.
  const target = event.target instanceof Element ? event.target : null
  root.value.classList.toggle('cursor--lock', Boolean(target?.closest(INTERACTIVE)))
}

onMounted(() => {
  // 모션이 허용될 때만 마우스를 따라다닙니다.
  watch(
    enabled,
    (on) => {
      const element = root.value
      // 모션이 꺼졌거나, 정밀한 포인터(마우스)가 없는 기기(휴대폰 등)면 아무것도 하지 않습니다.
      if (!on || !element || !window.matchMedia('(pointer: fine)').matches) return
      // gsap.quickTo: 같은 속성을 아주 자주 바꿀 때 쓰는 빠른 함수. 부를 때마다 목표만 바꾸고 0.28초에 걸쳐 따라갑니다.
      moveX = gsap.quickTo(element, 'x', { duration: 0.28, ease: 'power3.out' })
      moveY = gsap.quickTo(element, 'y', { duration: 0.28, ease: 'power3.out' })
      window.addEventListener('pointermove', onMove, { passive: true })
      // 모션 설정이 바뀌거나 컴포넌트가 사라질 때 정리합니다(Vue 3.5의 onWatcherCleanup).
      onWatcherCleanup(() => {
        window.removeEventListener('pointermove', onMove)
        delete element.dataset.ready
      })
    },
    { immediate: true },
  )
})
</script>

<template>
  <div v-show="enabled" ref="root" class="cursor" aria-hidden="true">
    <!-- 장식이라 낭독기에서 숨깁니다(위 aria-hidden). 네모 테두리와 좌표 글자로 이뤄집니다. -->
    <span class="cursor__ring" />
    <span class="cursor__readout">{{ readout }}</span>
  </div>
</template>

<style scoped>
/* 크기 0인 기준점을 화면 맨 위 층에 두고 transform으로 옮깁니다. 마우스 조작은 통과시키고,
   mix-blend-mode: difference로 아래 색과 반전시켜 어떤 바탕에서도 보이게 합니다. 처음에는 투명합니다. */
.cursor {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 160;
  width: 0;
  height: 0;
  pointer-events: none;
  mix-blend-mode: difference;
  color: #fff;
  opacity: 0;
}

/* 마우스가 한 번 움직인 뒤에 보입니다. */
.cursor[data-ready='1'] {
  opacity: 1;
}

/* 조준 네모(기준점을 중심으로) */
.cursor__ring {
  position: absolute;
  top: -1.125rem;
  left: -1.125rem;
  width: 2.25rem;
  height: 2.25rem;
  border: 1px solid currentcolor;
  transition:
    transform 0.35s var(--ease-out),
    border-radius 0.35s var(--ease-out);
}

/* 누를 수 있는 요소 위: 커지며 45° 돌아 마름모가 됩니다. */
.cursor--lock .cursor__ring {
  transform: scale(1.5) rotate(45deg);
}

/* 좌표 글자 */
.cursor__readout {
  position: absolute;
  top: 1.5rem;
  left: 1.5rem;
  font: 400 0.625rem var(--font-mono);
  white-space: nowrap;
}

/* 터치 기기에서는 숨깁니다. */
@media (pointer: coarse) {
  .cursor {
    display: none;
  }
}
</style>
