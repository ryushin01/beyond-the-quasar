<script setup lang="ts">
// 사이트 바닥글입니다. 맺음 문구와 관제 화면으로 가는 단추, 큰 "QUASAR" 글자, 출처·면책 안내가 있습니다.
// 큰 글자는 마우스에 가까운 글자일수록 넓고 굵어집니다.
import { useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import { ROUTES } from '@/shared/config'
import { EASE, gsap, useGsapContext, useMotionPreference } from '@/shared/motion'

const { t } = useI18n()
const { enabled } = useMotionPreference()

const WORD = 'QUASAR'
// 데이터·글꼴의 출처는 화면에 길게 적지 않고 저장소 README의 "출처" 절로 연결합니다.
const SOURCES_URL = 'https://github.com/ryushin01/beyond-the-quasar#출처'
const root = useTemplateRef<HTMLElement>('root')
const giant = useTemplateRef<HTMLElement>('giant')
// 큰 글자의 글자 요소들(한 번 모아 두고 계속 씀)
let letters: HTMLElement[] = []

// 마우스가 큰 글자 위에서 움직일 때: 가까운 글자일수록 넓어지고 굵어져, 글자들이 파도처럼 자리를 내줍니다.
function onMove(event: PointerEvent): void {
  // 모션이 꺼져 있거나 마우스가 아니면(터치·펜) 하지 않습니다.
  if (!enabled.value || event.pointerType !== 'mouse') return
  for (const letter of letters) {
    const box = letter.getBoundingClientRect()
    // 마우스와 글자 가운데 사이의 가로 거리(화면 폭 대비 비율)
    const distance = Math.abs(event.clientX - (box.left + box.width / 2)) / window.innerWidth
    // 가까울수록 1, 화면 폭의 약 1/4 이상 떨어지면 0
    const force = Math.max(0, 1 - distance * 4.2)
    gsap.to(letter, {
      // 가변 글꼴의 폭(70~125%)과 굵기(300~900)를 바꿉니다.
      fontStretch: `${70 + force * 55}%`,
      fontWeight: 300 + force * 600,
      duration: 0.5,
      ease: 'power3.out',
      // 같은 글자에 걸려 있던 앞선 움직임을 덮어씁니다(움직임이 쌓이지 않게).
      overwrite: 'auto',
    })
  }
}

// 마우스가 떠나면 원래 모양으로 돌아갑니다.
function onLeave(): void {
  gsap.to(letters, { fontStretch: '92%', fontWeight: 800, duration: 0.8, ease: EASE.out, overwrite: 'auto' })
}

// 등장 연출: 큰 글자가 화면 아래쪽(95% 지점)에 들어오면 글자가 한 자씩 아래에서 올라옵니다.
useGsapContext(
  root,
  () => {
    gsap.from(letters, {
      yPercent: 105,
      duration: 1.2,
      ease: EASE.out,
      stagger: 0.05,
      scrollTrigger: { trigger: giant.value, start: 'top 95%' },
    })
  },
  // before는 모션이 꺼져 있어도 실행됩니다. 글자 목록은 여기서 모아 둡니다.
  { before: () => (letters = giant.value ? [...giant.value.querySelectorAll<HTMLElement>('.footer__letter')] : []) },
)
</script>

<template>
  <footer ref="root" class="footer scope-dark">
    <div class="footer__top">
      <p class="footer__lead">{{ t('home.footerLead') }}</p>
      <RouterLink :to="ROUTES.control" class="footer__cta">{{ t('home.footerCta') }}</RouterLink>
    </div>
    <!-- 큰 글자는 장식이라 낭독기에서 숨깁니다. -->
    <div ref="giant" class="footer__giant" aria-hidden="true" @pointermove="onMove" @pointerleave="onLeave">
      <span v-for="(letter, index) in WORD" :key="index" class="footer__letter">{{ letter }}</span>
    </div>
    <div class="footer__notes">
      <p>
        <a class="footer__credits" :href="SOURCES_URL">{{ t('home.credits') }}</a>
      </p>
      <p>
        <RouterLink :to="ROUTES.galaxy" class="footer__credits">{{ t('home.footerGalaxy') }}</RouterLink>
      </p>
      <p>{{ t('home.disclaimer') }}</p>
    </div>
  </footer>
</template>

<style scoped>
/* 바닥글: 검은 바탕 */
.footer {
  position: relative;
  padding: clamp(3rem, 6vw, 5rem) var(--margin) 1.5rem;
  background: #000;
  color: #fff;
  overflow: hidden;
}

/* 맺음 문구(왼쪽)와 단추(오른쪽) */
.footer__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

/* 맺음 문구 */
.footer__lead {
  margin: 0;
  font-size: clamp(1.5rem, 3vw, 2.75rem);
  font-weight: 800;
  letter-spacing: -0.02em;
}

/* 알약 모양 단추 */
.footer__cta {
  display: inline-flex;
  align-items: center;
  min-height: 3.25rem;
  padding: 0 1.75rem;
  background: #fff;
  color: #000;
  border-radius: 999px;
  font-weight: 700;
  text-decoration: none;
  transition:
    background-color 0.25s ease,
    color 0.25s ease,
    transform 0.5s var(--ease-out);
}

/* 호버하면 신호색으로 바뀌며 살짝 커집니다. */
.footer__cta:hover {
  background: var(--signal);
  color: var(--on-signal);
  transform: scale(1.05);
}

/* 큰 글자: 화면 폭에 맞춰 커지고(17vw) 글자를 양 끝까지 벌립니다. overflow: hidden은 글자가 아래에서 올라오는 연출의 가림막입니다. */
.footer__giant {
  display: flex;
  justify-content: space-between;
  margin: clamp(2rem, 4vw, 4rem) 0 1.5rem;
  overflow: hidden;
  font: 800 clamp(3rem, 17vw, 20rem) / 0.86 var(--font-display);
  font-stretch: 92%;
  letter-spacing: -0.03em;
  user-select: none;
}

/* 글자 하나(transform을 받으려면 inline-block) */
.footer__letter {
  display: inline-block;
}

/* 출처·면책 안내: 칸 폭 20rem 이상으로 자동 맞춤 */
.footer__notes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
  gap: 0.75rem var(--gutter);
  padding-top: 1rem;
  border-top: 1px solid rgb(255 255 255 / 25%);
  color: #bdbdbd;
  font-size: 0.8125rem;
  line-height: 1.5;
}

/* 문단 기본 여백 지우기 */
.footer__notes p {
  margin: 0;
}

/* 출처 링크 밑줄 */
.footer__credits {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
</style>
