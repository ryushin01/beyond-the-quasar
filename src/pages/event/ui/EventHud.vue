<script setup lang="ts">
// 이벤트 화면 가장자리의 테두리와 아래 띠(시뮬레이션 안내, 스크롤 안내, "02 / 04" 같은 장 번호)입니다.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { CHAPTERS } from '../lib/chapters'

// active: 지금 장의 순번
const { active } = defineProps<{ active: number }>()

const { t } = useI18n()
// 숫자를 두 자리로(1 → "01")
const pad = (value: number): string => String(value).padStart(2, '0')
const activeNumber = computed(() => pad(active + 1))
</script>

<template>
  <div class="event__sticky event__sticky--hud">
    <!-- 테두리와 띠는 장식이라 낭독기에서 숨깁니다(지금 장은 왼쪽 목차의 aria-current가 알려 줌). -->
    <div class="event__frame" aria-hidden="true" />
    <div class="event__bar" aria-hidden="true">
      <span>{{ t('event.simulation') }}</span>
      <span class="event__bar-center">{{ t('event.scroll') }}</span>
      <span>{{ activeNumber }} / {{ pad(CHAPTERS.length) }}</span>
    </div>
  </div>
</template>

<style scoped>
/* 모서리를 깎은 1px 테두리. 바깥 팔각형에서 1px 안쪽 팔각형을 뺀 모양을 clip-path(evenodd)로 만들어 선만 남깁니다. */
.event__frame {
  position: absolute;
  inset: calc(var(--chrome-height) + 0.5rem) var(--frame-inset) var(--frame-inset);
  background: var(--hud-line);
  clip-path: polygon(
    evenodd,
    var(--cut) 0,
    calc(100% - var(--cut)) 0,
    100% var(--cut),
    100% calc(100% - var(--cut)),
    calc(100% - var(--cut)) 100%,
    var(--cut) 100%,
    0 calc(100% - var(--cut)),
    0 var(--cut),
    var(--cut) 0,
    var(--cut) 1px,
    calc(var(--cut) + 0.4px) 1px,
    1px calc(var(--cut) + 0.4px),
    1px calc(100% - var(--cut) - 0.4px),
    calc(var(--cut) + 0.4px) calc(100% - 1px),
    calc(100% - var(--cut) - 0.4px) calc(100% - 1px),
    calc(100% - 1px) calc(100% - var(--cut) - 0.4px),
    calc(100% - 1px) calc(var(--cut) + 0.4px),
    calc(100% - var(--cut) - 0.4px) 1px,
    var(--cut) 1px
  );
}

/* 아래 띠. 스크롤되는 본문이 뒤로 지나가도 글자가 겹쳐 읽히지 않게 어두운 바탕을 깝니다. */
.event__bar {
  position: absolute;
  left: var(--frame-inset);
  right: var(--frame-inset);
  bottom: var(--frame-inset);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  height: 3rem;
  padding: 0 calc(var(--cut) + 0.75rem);
  border-top: 1px solid var(--hud-line);
  background: rgb(0 3 12 / 86%);
  color: var(--hud-text);
  font: 500 0.75rem var(--font-mono);
  text-transform: uppercase;
}

/* 좁은 화면에서는 가운데 안내를 숨깁니다. */
@media (width <= 899px) {
  .event__bar-center {
    display: none;
  }
}
</style>
