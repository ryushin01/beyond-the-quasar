<script setup lang="ts">
// 머리글의 설정 단추 세 개입니다: 언어 전환, 밝은/어두운 테마, 모션 정지.
import { symSharpDarkMode, symSharpLightMode, symSharpPause, symSharpPlayArrow } from '@quasar/extras/material-symbols-sharp'
import { useQuasar } from 'quasar'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { isOneOf, readStorage, writeStorage } from '@/shared/lib'
import { useMotionPreference } from '@/shared/motion'

// 테마를 저장하는 키
const THEME_KEY = 'btq:theme'

// locale: 지금 언어(바꾸면 화면 전체 문구가 바뀜)
const { t, locale } = useI18n()
const $q = useQuasar()
const motion = useMotionPreference()

// 어두운 테마인지(Quasar의 다크 모드 상태)
const isDark = computed(() => $q.dark.isActive)
// 저장된 테마로 시작합니다. 값이 없거나 허용 목록 밖이면 어두운 테마입니다.
$q.dark.set(readStorage(THEME_KEY, 'dark', isOneOf(['dark', 'light'] as const)) === 'dark')
// 테마가 바뀔 때마다 <html data-theme>(CSS 변수 전환용)와 저장소를 맞춥니다.
watch(
  isDark,
  (dark) => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    writeStorage(THEME_KEY, dark ? 'dark' : 'light')
  },
  { immediate: true },
)
</script>

<template>
  <div class="prefs">
    <!-- 언어 전환: 단추에는 "바꿀 언어"를 적습니다. lang 속성으로 그 글자의 언어를 알려 낭독기가 맞는 발음으로 읽게 합니다. -->
    <button
      type="button"
      class="prefs__btn prefs__btn--text"
      :lang="locale === 'ko' ? 'en' : 'ko'"
      :aria-label="locale === 'ko' ? t('prefs.toEnglish') : t('prefs.toKorean')"
      @click="locale = locale === 'ko' ? 'en' : 'ko'"
    >
      {{ locale === 'ko' ? 'EN' : 'KO' }}
    </button>
    <!-- 테마 전환: 아이콘만 있는 단추라 aria-label로 이름을 줍니다. -->
    <button type="button" class="prefs__btn" :aria-label="isDark ? t('prefs.themeLight') : t('prefs.themeDark')" @click="$q.dark.toggle()">
      <q-icon :name="isDark ? symSharpLightMode : symSharpDarkMode" size="1.125rem" />
    </button>
    <!-- 모션 정지: OS에서 이미 "동작 줄이기"를 켰다면 바꿀 것이 없으므로 꺼 둡니다. -->
    <button
      type="button"
      class="prefs__btn"
      :aria-label="motion.enabled.value ? t('prefs.motionPause') : t('prefs.motionPlay')"
      :aria-pressed="!motion.enabled.value"
      :disabled="motion.reduced.value === 'reduce'"
      @click="motion.toggle()"
    >
      <q-icon :name="motion.enabled.value ? symSharpPause : symSharpPlayArrow" size="1.125rem" />
    </button>
  </div>
</template>

<style scoped>
/* 단추 세 개를 한 줄로 */
.prefs {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

/* 정사각형 단추(2.5rem). 테두리는 투명하게 자리만 잡아 두어, 호버 때 크기가 변하지 않습니다. */
.prefs__btn {
  display: inline-grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  background: transparent;
  border: 1px solid transparent;
  color: var(--ink);
  cursor: pointer;
  transition: border-color 0.18s ease;
}

/* 꺼진 단추 */
.prefs__btn:disabled {
  color: var(--muted);
  cursor: default;
}

/* 켜진 단추에 마우스를 올리면 테두리가 보입니다. */
.prefs__btn:hover:not(:disabled) {
  border-color: var(--line-strong);
}

/* 글자 단추(EN/KO) */
.prefs__btn--text {
  font: 600 0.8125rem var(--font-mono);
}
</style>
