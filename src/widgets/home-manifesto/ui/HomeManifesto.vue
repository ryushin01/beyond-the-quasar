<script setup lang="ts">
// 홈의 선언문 구역입니다. 스크롤하면 화면이 멈춘 채(pin) 낱말이 하나씩 밝아지고, 끝에 파란 점이 커져 다음 구역의 바탕이 됩니다.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import { gsap, useGsapContext } from '@/shared/motion'

const { t, locale } = useI18n()

const root = useTemplateRef<HTMLElement>('root')
// 문장을 띄어쓰기로 나눈 낱말들. 낱말마다 따로 밝아지게 하려는 것입니다.
const words = computed(() => t('home.manifesto').split(' '))
// 연출 만들기. 언어가 바뀌면 낱말 수가 달라지므로 다시 만듭니다(watch: [locale]).
// 화면을 붙잡는(pin) 구역은 뒤따르는 구역들의 위치를 바꾸므로, 만든 뒤 위치를 다시 계산합니다(refresh: true).
useGsapContext(
  root,
  () => {
    const timeline = gsap.timeline({
      // pin: 구역을 화면에 고정. end '+=220%': 화면 높이의 2.2배를 스크롤하는 동안. scrub 0.4: 스크롤을 0.4초 늦게 부드럽게 따라감
      scrollTrigger: { trigger: root.value, start: 'top top', end: '+=220%', pin: true, scrub: 0.4 },
    })
    timeline
      // 낱말이 흐린 상태(0.16)에서 차례로 또렷해집니다.
      .fromTo('.manifesto__word', { opacity: 0.16 }, { opacity: 1, stagger: 0.1, duration: 0.5, ease: 'none' })
      // 빈 트윈: 다 밝아진 문장을 잠깐 그대로 보여 주는 "쉼"입니다.
      .to({}, { duration: 0.6 })
      // 파란 점이 화면을 덮을 만큼 커져 다음 구역의 바탕색이 됩니다.
      .fromTo('.manifesto__dot', { scale: 0 }, { scale: 1, duration: 2.4, ease: 'expo.in' })
  },
  { watch: [locale], refresh: true },
)
</script>

<template>
  <section id="manifesto" ref="root" class="manifesto">
    <p class="manifesto__text">
      <!-- 낱말을 span으로 감싸고 그 사이에 공백 글자를 넣습니다. 태그 사이 줄바꿈이 공백으로 보이지 않게 꺾쇠를 붙여 씁니다. -->
      <template v-for="(word, index) in words" :key="index"
        ><span class="manifesto__word">{{ word }}</span
        >{{ ' ' }}</template
      >
    </p>
    <span class="manifesto__dot" aria-hidden="true" />
  </section>
</template>

<style scoped>
/* 구역: 화면 높이를 채우고 문장을 세로 가운데에 */
.manifesto {
  position: relative;
  display: flex;
  align-items: center;
  min-height: 100svh;
  padding: 6rem var(--margin);
  overflow: hidden;
  background: var(--paper);
}

/* 큰 문장 */
.manifesto__text {
  position: relative;
  max-width: 62rem;
  margin: 0;
  font-size: clamp(1.75rem, 4.4vw, 4.5rem);
  font-weight: 800;
  line-height: 1.18;
  letter-spacing: -0.02em;
}

/* 파란 점: 화면보다 훨씬 큰 원(300vmax)을 가운데에 두고 크기 0에서 시작합니다. 커지면 화면 전체를 덮습니다. */
.manifesto__dot {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 300vmax;
  height: 300vmax;
  margin: -150vmax 0 0 -150vmax;
  border-radius: 50%;
  background: #1a3fe0;
  transform: scale(0);
  pointer-events: none;
}

/* 모션이 꺼져 있으면 점을 쓰지 않습니다. */
[data-motion='off'] .manifesto__dot {
  display: none;
}
</style>
