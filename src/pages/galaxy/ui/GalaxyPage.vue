<script setup lang="ts">
// 커밋 은하수 화면입니다. 공개 저장소들의 커밋·가지 기록을 3D 은하로 보여 줍니다.
// 저장소 하나가 행성계 하나: 본선(main) 커밋은 별 둘레의 나선에, 병합으로 들어온 가지는 본선에서 솟았다 돌아오는 호에 놓입니다.
// 자료는 저장소의 스냅샷 파일만 읽으므로(실행 중 GitHub 요청 없음) 오프라인에서도 뜹니다.
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import { COMMIT_GROUPS, summarizeGalaxy, summarizeSystem, useCommitGalaxy } from '@/entities/commit'
import { formatUtc } from '@/shared/lib'
import { EASE, gsap, useMotionPreference, useSmoothScroll } from '@/shared/motion'
import { DataRow, PanelFrame } from '@/shared/ui'
import { CommitGalaxy } from '@/widgets/commit-galaxy'

// 부드러운 스크롤(다른 화면과 같은 느낌)
useSmoothScroll()

const { t } = useI18n()
const { enabled } = useMotionPreference()
const { systems, owner, fetchedAt, isPending, isError, refetch } = useCommitGalaxy()

const root = useTemplateRef<HTMLElement>('root')
// 고른 행성계의 번호(없으면 은하 전체를 봄)
const selected = ref<number | null>(null)

// 은하 전체의 합계와, 저장소마다의 요약(목록에 씀)
const total = computed(() => summarizeGalaxy(systems.value))
const rows = computed(() => systems.value.map((system) => ({ system, stats: summarizeSystem(system) })))
// 고른 행성계와 그 요약
const current = computed(() => (selected.value === null ? null : (rows.value[selected.value] ?? null)))
// 고른 저장소의 최근 커밋 여섯 개(최신이 위)
const RECENT_COUNT = 6
const recent = computed(() => current.value?.system.commits.slice(-RECENT_COUNT).reverse() ?? [])

// 날짜만(YYYY-MM-DD). 스냅샷의 시각은 UTC 기준입니다.
const day = (date: Date | null): string => (date ? date.toISOString().slice(0, 10) : '—')
// 저장소의 GitHub 주소. 저장소 이름은 스냅샷에서 온 값이라 주소에 넣을 수 있게 인코딩합니다.
const repoUrl = computed(() =>
  current.value ? `https://github.com/${encodeURIComponent(owner.value)}/${encodeURIComponent(current.value.system.name)}` : '',
)

// 등장 연출: 제목이 아래에서 올라오고 소개가 뒤따릅니다. 모션을 껐으면 만들지 않습니다.
let context: gsap.Context | undefined
onMounted(() => {
  if (!enabled.value) return
  context = gsap.context(() => {
    gsap.from('.galaxy-page__title > span', { yPercent: 110, duration: 1.1, ease: EASE.out })
    gsap.from('.galaxy-page__intro > *', { autoAlpha: 0, y: 16, duration: 0.8, ease: EASE.soft, delay: 0.25, stagger: 0.08 })
  }, root.value ?? undefined)
})
// 화면을 떠날 때 연출이 바꾼 스타일을 되돌립니다.
onBeforeUnmount(() => context?.revert())
</script>

<template>
  <div ref="root" class="galaxy-page">
    <header class="galaxy-page__head">
      <h1 class="galaxy-page__title">
        <span>{{ t('galaxy.title') }}</span>
      </h1>
      <div class="galaxy-page__intro">
        <p>{{ t('galaxy.lead') }}</p>
        <!-- 스냅샷 기준일과 합계. 자료가 준비된 뒤에만 보입니다. -->
        <p v-if="systems.length" class="galaxy-page__meta">
          {{ t('galaxy.snapshot', { date: day(fetchedAt), systems: total.systems, commits: total.commits, branches: total.branches }) }}
        </p>
      </div>
    </header>

    <!-- 받는 중 -->
    <p v-if="isPending" class="galaxy-page__state" role="status">{{ t('galaxy.loading') }}</p>
    <!-- 스냅샷을 읽지 못했을 때: 안내와 다시 시도 -->
    <div v-else-if="isError" class="galaxy-page__state" role="alert">
      <p>{{ t('galaxy.error') }}</p>
      <q-btn outline square no-caps :label="t('galaxy.retry')" @click="refetch()" />
    </div>

    <div v-else class="galaxy-page__body">
      <PanelFrame :title="t('galaxy.map')" code="GLX" class="galaxy-page__map">
        <CommitGalaxy v-model:selected="selected" :systems="systems" />
      </PanelFrame>

      <div class="galaxy-page__column">
        <!-- 고른 행성계의 상세. 고르기 전에는 안내 문구 -->
        <PanelFrame :title="current ? current.system.name : t('galaxy.detail')" code="SYS" class="galaxy-page__detail">
          <div v-if="current" class="galaxy-page__info">
            <p v-if="current.system.description" class="galaxy-page__desc">{{ current.system.description }}</p>
            <dl class="galaxy-page__rows">
              <DataRow :label="t('galaxy.commits')">
                {{ current.stats.commits }}
                <span v-if="current.system.truncated" class="galaxy-page__dim">{{ t('galaxy.truncated') }}</span>
              </DataRow>
              <DataRow :label="t('galaxy.branches')" :value="current.stats.branches" />
              <DataRow :label="t('galaxy.period')" :value="`${day(current.stats.first)} ~ ${day(current.stats.last)}`" />
              <DataRow
                v-for="group in COMMIT_GROUPS"
                :key="group"
                :label="t(`galaxy.kinds.${group}`)"
                :value="current.stats.groups[group]"
              />
            </dl>
            <h3 class="galaxy-page__sub label-mono">{{ t('galaxy.recent') }}</h3>
            <ol class="galaxy-page__commits">
              <li v-for="(row, index) in recent" :key="index">
                <time :datetime="new Date(row[0] * 1000).toISOString()">{{ formatUtc(new Date(row[0] * 1000), true) }}</time>
                <span>{{ row[4] }}</span>
              </li>
            </ol>
            <!-- 바깥 사이트로 가는 링크: 새 탭에서 열고, 열린 쪽이 이 창을 건드리지 못하게 합니다(rel). -->
            <a class="galaxy-page__link" :href="repoUrl" target="_blank" rel="noopener noreferrer">{{ t('galaxy.openRepo') }}</a>
          </div>
          <p v-else class="galaxy-page__empty">{{ t('galaxy.selectPrompt') }}</p>
        </PanelFrame>

        <!-- 행성계 목록: 그림 없이도 고를 수 있는 길이자, 그림의 글 대안 -->
        <PanelFrame :title="t('galaxy.systems')" code="LST" class="galaxy-page__list-panel">
          <ul class="galaxy-page__list">
            <li v-for="(row, index) in rows" :key="row.system.name">
              <button
                type="button"
                class="galaxy-page__item"
                :aria-pressed="index === selected"
                @click="selected = index === selected ? null : index"
              >
                <span class="galaxy-page__name">{{ row.system.name }}</span>
                <span class="galaxy-page__count">{{
                  t('galaxy.itemMeta', { commits: row.stats.commits, branches: row.stats.branches })
                }}</span>
              </button>
            </li>
          </ul>
        </PanelFrame>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 화면 여백(관측 화면과 같은 값) */
.galaxy-page {
  padding: clamp(2rem, 5vw, 4.5rem) var(--margin) clamp(4rem, 8vw, 7rem);
}

/* 머리 부분: 12칸 격자(제목 8칸 + 소개 4칸) */
.galaxy-page__head {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  align-items: end;
  gap: 1rem var(--gutter);
  margin-bottom: clamp(2rem, 5vw, 4rem);
}

/* 큰 제목. overflow: hidden은 글자가 아래에서 올라오는 연출의 가림막입니다. */
.galaxy-page__title {
  grid-column: span 8;
  margin: 0;
  overflow: hidden;
  padding-bottom: 0.14em;
  font-size: clamp(2.75rem, 9vw, 9rem);
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.03em;
}

/* 움직이는 글자 */
.galaxy-page__title > span {
  display: inline-block;
}

/* 소개 글 */
.galaxy-page__intro {
  grid-column: span 4;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.galaxy-page__intro p {
  margin: 0;
  line-height: 1.6;
}

/* 스냅샷 기준일과 합계 */
.galaxy-page__meta {
  color: var(--muted);
  font: 500 0.75rem/1.6 var(--font-mono);
}

/* 받는 중·오류 안내 */
.galaxy-page__state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1rem;
  padding: 2rem 1rem;
  border: 1px solid var(--line);
}

.galaxy-page__state p {
  margin: 0;
}

/* 본문: 좁은 화면에서는 위에서 아래로 */
.galaxy-page__body {
  display: grid;
  gap: var(--gutter);
}

/* 패널 테두리 */
.galaxy-page__map,
.galaxy-page__detail,
.galaxy-page__list-panel {
  border: 1px solid var(--line);
}

/* 오른쪽 기둥: 상세와 목록 */
.galaxy-page__column {
  display: flex;
  flex-direction: column;
  gap: var(--gutter);
  min-width: 0;
}

/* 저장소 설명 */
.galaxy-page__desc {
  margin: 0;
  padding: 1rem 1rem 0.75rem;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

/* 값 목록: DataRow가 자기 여백을 가지므로 기본 여백을 없앱니다. */
.galaxy-page__rows {
  margin: 0;
  border-top: 1px solid var(--line);
}

/* "최근 300개만" 같은 덧붙임 */
.galaxy-page__dim {
  margin-left: 0.5rem;
  color: var(--muted);
}

/* 작은 제목 */
.galaxy-page__sub {
  margin: 1rem 1rem 0.5rem;
}

/* 최근 커밋 목록 */
.galaxy-page__commits {
  margin: 0;
  padding: 0;
  list-style: none;
}

.galaxy-page__commits li {
  display: grid;
  gap: 0.125rem;
  padding: 0.5rem 1rem;
  border-top: 1px solid var(--line);
  font-size: 0.8125rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.galaxy-page__commits time {
  color: var(--muted);
  font: 500 0.6875rem var(--font-mono);
}

/* GitHub 링크(누르는 높이 44px) */
.galaxy-page__link {
  display: flex;
  align-items: center;
  min-height: 2.75rem;
  padding: 0 1rem;
  border-top: 1px solid var(--line);
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

/* 고르기 전의 안내 */
.galaxy-page__empty {
  margin: 0;
  padding: 1rem;
  color: var(--muted);
  line-height: 1.6;
}

/* 행성계 목록: 길어지면 패널 안에서 스크롤 */
.galaxy-page__list {
  max-height: 24rem;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

/* 목록의 한 줄(단추) */
.galaxy-page__item {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 1rem;
  width: 100%;
  min-height: 2.75rem;
  padding: 0.5rem 1rem;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.galaxy-page__item:hover {
  background: var(--raised);
}

/* 고른 줄: 강조색 바탕 */
.galaxy-page__item[aria-pressed='true'] {
  background: var(--signal);
  color: var(--on-signal);
}

.galaxy-page__name {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.galaxy-page__count {
  flex-shrink: 0;
  font: 500 0.6875rem var(--font-mono);
  opacity: 0.8;
}

/* 좁은 화면: 제목과 소개를 위아래로 */
@media (width < 900px) {
  .galaxy-page__title,
  .galaxy-page__intro {
    grid-column: 1 / -1;
  }
}

/* 넓은 화면: 그림(왼쪽)과 상세·목록(오른쪽 24rem)을 나란히 */
@media (width >= 1000px) {
  .galaxy-page__body {
    grid-template-columns: minmax(0, 1fr) 24rem;
    align-items: start;
  }
}
</style>
