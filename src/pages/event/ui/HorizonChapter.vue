<script setup lang="ts">
// 이벤트 화면의 "지평선" 장입니다. 블랙홀 장면 위에 제목과, 사건의 지평선에 관한 사실 세 가지를 보여 줍니다.
import { useI18n } from 'vue-i18n'

import { sectionId } from '../lib/chapters'

// 번역 파일의 facts 배열에 든 항목 수
const FACT_COUNT = 3

const { t } = useI18n()
</script>

<template>
  <section :id="sectionId('horizon')" class="chapter chapter--horizon" tabindex="-1" aria-labelledby="event-horizon-title">
    <div class="horizon">
      <div class="horizon__copy">
        <p class="horizon__kicker" data-reveal>{{ t('event.horizon.kicker') }}</p>
        <h2 id="event-horizon-title" class="horizon__title" data-reveal>
          <span>{{ t('event.horizon.titleA') }}</span>
          <span>{{ t('event.horizon.titleB') }}</span>
        </h2>
      </div>
      <!-- aside: 본문을 보충하는 곁들임 내용. 이름(aria-label)을 붙여 낭독기의 영역 목록에 나오게 합니다. -->
      <aside class="facts" :aria-label="t('event.horizon.factsLabel')" data-reveal>
        <p class="eyebrow">{{ t('event.horizon.eyebrow') }}</p>
        <dl class="facts__list">
          <!-- v-for="index in 3"은 1, 2, 3을 돕니다. 번역 키의 배열 순번은 0부터라 1을 뺍니다. -->
          <div v-for="index in FACT_COUNT" :key="index" class="facts__item">
            <dt>{{ t(`event.horizon.facts[${index - 1}].name`) }}</dt>
            <dd>
              <strong>{{ t(`event.horizon.facts[${index - 1}].value`) }}</strong>
              <span>{{ t(`event.horizon.facts[${index - 1}].detail`) }}</span>
            </dd>
          </div>
        </dl>
        <p class="facts__render">{{ t('event.horizon.render') }}</p>
      </aside>
    </div>
  </section>
</template>

<style scoped>
/* 제목(왼쪽)과 사실 상자(오른쪽) */
.horizon {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(16rem, 23rem);
  align-items: end;
  gap: 2rem;
  width: 100%;
}

/* 제목 위의 한 줄 */
.horizon__kicker {
  margin: 0 0 0.5rem;
  color: #b9bbc8;
  font-size: 1rem;
}

/* 사실 상자: 반투명 바탕에 뒤 화면을 흐리게 비춥니다(backdrop-filter). */
.facts {
  padding: 1.25rem;
  background: rgb(10 10 16 / 50%);
  border: 1px solid rgb(255 255 255 / 22%);
  backdrop-filter: blur(10px);
  color: #b9bbc8;
}

/* dl의 기본 여백 지우기 */
.facts__list {
  margin: 0;
}

/* 항목 하나 */
.facts__item {
  padding-block: 0.625rem;
  border-top: 1px solid rgb(255 255 255 / 16%);
}

/* 항목 이름 */
.facts dt {
  font: 500 0.75rem var(--font-mono);
  color: #8b8d9c;
}

/* 값과 설명을 위아래로 */
.facts dd {
  display: grid;
  margin: 0.125rem 0 0;
  font-size: 0.875rem;
  line-height: 1.45;
}

/* 값(흰색으로 강조) */
.facts strong {
  color: #fff;
  font-weight: 700;
}

/* 그림에 관한 설명 */
.facts__render {
  margin: 0.5rem 0 0;
  padding-top: 0.625rem;
  border-top: 1px solid rgb(255 255 255 / 16%);
  color: #8b8d9c;
  font-size: 0.8125rem;
  line-height: 1.45;
}

/* 좁은 화면: 위아래로 쌓습니다. */
@media (width <= 1000px) {
  .horizon {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
