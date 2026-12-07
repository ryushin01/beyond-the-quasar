<script setup lang="ts">
// 명령 팔레트의 본문입니다: 검색 입력란 + 결과 목록. 위성·화면·지상국을 찾아 바로 이동하거나 바꿉니다.
import { useQuasar } from 'quasar'
// nextTick: 화면(DOM)이 갱신된 "다음"에 실행합니다.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import { SITES, useObserver } from '@/entities/observer'
import { useSatelliteCatalog, useTracking, useWatchlist } from '@/entities/satellite'
import { ROUTES } from '@/shared/config'

import { searchCommands, type CommandItem } from '../lib/search'

// close: 항목을 실행한 뒤 대화상자를 닫아 달라고 부모에게 알립니다.
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const $q = useQuasar()
const router = useRouter()
const observer = useObserver()
const tracking = useTracking()
const watchlist = useWatchlist()
// 위성 목록(이미 다른 화면에서 받았다면 캐시를 그대로 씀)
const { satellites } = useSatelliteCatalog()

// 검색어
const query = ref('')
// 화살표 키로 고른 항목의 순번
const activeIndex = ref(0)
// 입력란과 목록 요소
const input = useTemplateRef<HTMLInputElement>('input')
const list = useTemplateRef<HTMLElement>('list')

// 보여 줄 결과. 검색어·언어·위성 목록·관심 목록 중 하나라도 바뀌면 다시 계산됩니다.
const results = computed(() =>
  searchCommands(query.value, {
    pages: [
      { to: ROUTES.control, label: t('nav.control') },
      { to: ROUTES.catalog, label: t('nav.catalog') },
      { to: ROUTES.observatory, label: t('nav.observatory') },
      { to: ROUTES.earth, label: t('nav.earth') },
      { to: ROUTES.event, label: t('nav.event') },
      // 머리글 메뉴에는 없는 화면도 검색으로는 찾을 수 있습니다.
      { to: ROUTES.galaxy, label: t('galaxy.title') },
    ],
    sites: SITES.map((site) => ({ id: site.id, label: t(`sites.${site.id}`) })),
    satellites: satellites.value,
    watched: watchlist.ids,
  }),
)
// 고른 항목의 요소 id. 입력란의 aria-activedescendant에 넣어 "지금 이 항목을 가리킨다"고 알립니다.
const activeId = computed(() => {
  const item = results.value[activeIndex.value]
  return item ? `palette-${item.id}` : undefined
})

// 결과가 바뀌면 맨 위 항목부터 다시 고릅니다.
watch(results, () => (activeIndex.value = 0))
// 고른 항목이 바뀌면 그 항목이 보이도록 목록을 스크롤합니다.
// DOM의 aria-selected가 바뀐 뒤여야 찾을 수 있어 nextTick을 씁니다. scrollIntoView?.는 jsdom(테스트)처럼 없는 환경 대비입니다.
watch(activeIndex, () => {
  void nextTick(() => list.value?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' }))
})

// 위(−1)·아래(+1)로 이동합니다. 끝에서 넘어가면 반대쪽 끝으로 돕니다.
function move(step: number): void {
  const count = results.value.length
  // + count를 해 두면 음수가 되어도 나머지 연산이 올바르게 돕니다.
  if (count) activeIndex.value = (activeIndex.value + step + count) % count
}

// 항목을 실행합니다.
function run(item: CommandItem | undefined): void {
  if (!item) return
  // 화면 항목: 그 주소로 이동. void는 "돌려주는 Promise를 기다리지 않겠다"는 표시입니다.
  if (item.kind === 'page') void router.push(item.to)
  // 위성 항목: 추적 대상으로 정하고 관제 화면으로 이동(주소에 ?sat=번호를 붙여 공유 가능하게)
  if (item.kind === 'satellite') {
    tracking.trackedId = item.satellite.noradId
    void router.push({ path: ROUTES.control, query: { sat: item.satellite.noradId } })
  }
  // 지상국 항목: 관측지를 바꾸고 알림을 띄웁니다.
  if (item.kind === 'site') {
    observer.siteId = item.siteId
    $q.notify({ message: t('palette.siteChanged', { site: item.label }), position: 'bottom', timeout: 2500 })
  }
  emit('close')
}

// 항목 오른쪽의 작은 글자: 위성은 NORAD 번호, 그 밖은 종류 이름
const kindLabel = (item: CommandItem): string => {
  if (item.kind === 'satellite') return `#${item.satellite.noradId}`
  return t(`palette.kind.${item.kind}`)
}

// defineExpose: 부모가 ref로 이 컴포넌트를 잡았을 때 쓸 수 있는 것을 정합니다. 여기서는 입력란에 초점 주기만 내놓습니다.
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div class="palette">
    <!-- role="combobox": "입력란 + 선택 목록" 조합임을 알립니다. 초점은 늘 입력란에 있고, 화살표 키로 목록 항목을 가리킵니다. -->
    <input
      ref="input"
      v-model="query"
      class="palette__input"
      type="text"
      role="combobox"
      aria-autocomplete="list"
      aria-expanded="true"
      aria-controls="palette-results"
      :aria-activedescendant="activeId"
      :aria-label="t('palette.label')"
      :placeholder="t('palette.placeholder')"
      autocomplete="off"
      spellcheck="false"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
      @keydown.enter.prevent="run(results[activeIndex])"
    />
    <ul id="palette-results" ref="list" class="palette__list" role="listbox" :aria-label="t('palette.results')">
      <!-- WAI-ARIA 콤보박스 패턴: 키보드는 입력란에서 처리하므로 항목 자체는 초점을 받지 않습니다. 클릭은 마우스용 지름길이라 아래 린트 규칙을 이 줄에서만 끕니다. -->
      <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/interactive-supports-focus -->
      <li
        v-for="(item, index) in results"
        :id="`palette-${item.id}`"
        :key="item.id"
        class="palette__option"
        :class="{ 'palette__option--mil': item.kind === 'satellite' && item.satellite.category === 'military' }"
        role="option"
        :aria-selected="index === activeIndex"
        @click="run(item)"
        @pointermove="activeIndex = index"
      >
        <span class="palette__name">{{ item.label }}</span>
        <span class="palette__kind">{{ kindLabel(item) }}</span>
      </li>
    </ul>
    <!-- role="status": 결과 개수가 바뀔 때마다 화면 낭독기가 읽어 줍니다. -->
    <p class="palette__foot" role="status">
      {{ results.length ? t('palette.count', { n: results.length }) : t('palette.empty') }}
    </p>
  </div>
</template>

<style scoped>
/* 팔레트 상자: 폭·높이를 화면에 맞춰 제한하고(min) 세로로 쌓습니다. */
.palette {
  display: flex;
  flex-direction: column;
  width: min(36rem, 92vw);
  max-height: min(32rem, 80vh);
  background: var(--raised);
  color: var(--ink);
  border: 1px solid var(--line-strong);
}

/* 검색 입력란. 대화상자 안에서 늘 초점이 여기에 있으므로 기본 초점 테두리는 뺍니다. */
.palette__input {
  width: 100%;
  padding: 1rem;
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--line-strong);
  color: var(--ink);
  font: 600 1.125rem var(--font-sans);
  outline: none;
}

/* 입력 전 안내 글자 */
.palette__input::placeholder {
  color: var(--muted);
  font-weight: 400;
}

/* 결과 목록: 남는 높이를 차지하고 넘치면 스크롤합니다. */
.palette__list {
  flex: 1;
  min-height: 0;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

/* 결과 한 줄: 이름은 왼쪽, 종류는 오른쪽 */
.palette__option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  min-height: 2.75rem;
  padding: 0.5rem 1rem;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
  transition: padding-left 0.3s var(--ease-out);
}

/* 고른 줄: 왼쪽에 신호색 막대를 그리고 글자를 살짝 밀어 넣습니다. */
.palette__option[aria-selected='true'] {
  padding-left: 1.375rem;
  box-shadow: inset 4px 0 0 var(--signal);
  background: var(--paper);
}

/* 항목 이름 */
.palette__name {
  font-weight: 600;
  font-size: 0.9375rem;
}

/* 군사 위성은 이름 앞에 경고색 마름모를 붙입니다. */
.palette__option--mil .palette__name::before {
  content: '◆ ';
  color: var(--alert);
}

/* 종류·번호(줄어들지 않게 flex: none) */
.palette__kind {
  flex: none;
  color: var(--muted);
  font: 400 0.75rem var(--font-mono);
}

/* 결과 개수 안내 */
.palette__foot {
  margin: 0;
  padding: 0.5rem 1rem;
  color: var(--muted);
  font: 500 0.75rem var(--font-mono);
}
</style>
