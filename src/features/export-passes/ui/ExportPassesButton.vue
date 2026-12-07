<script setup lang="ts">
// 예측한 통과를 달력 파일(.ics)로 내려받는 단추입니다.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { Pass } from '@/entities/satellite'
import { downloadText, formatNumber, formatUtc, icsDate, toIcs } from '@/shared/lib'

// 내보낼 위성 하나와 그 통과들. <script setup> 안에서 export한 타입은 다른 파일에서 가져다 쓸 수 있습니다.
export interface PassExportItem {
  noradId: number
  name: string
  // visible: 맨눈으로 보일 수 있는 통과인지(선택)
  passes: (Pass & { visible?: boolean })[]
}

// items: 내보낼 목록, siteName: 일정의 장소 칸에 적을 관측지 이름, filename: 저장할 파일 이름
const { items, siteName, filename } = defineProps<{ items: PassExportItem[]; siteName: string; filename: string }>()

const { t } = useI18n()
// 통과가 모두 몇 번인지(단추 글자에 보이고, 0이면 단추를 끔)
const count = computed(() => items.reduce((sum, item) => sum + item.passes.length, 0))

// 달력 일정으로 만들어 내려받습니다.
function download(): void {
  // flatMap: 위성마다 만든 일정 배열을 한 배열로 이어 붙입니다.
  const events = items.flatMap((item) =>
    item.passes.map((pass) => ({
      // 같은 통과를 다시 받아도 달력이 겹쳐 넣지 않도록 "위성 번호 + 시작 시각"으로 고유 이름(UID)을 정합니다.
      uid: `pass-${item.noradId}-${icsDate(pass.aos)}@beyond-the-quasar`,
      start: pass.aos,
      end: pass.los,
      // 제목: 위성 이름과 최고 고도. 맨눈 관측이 가능하면 표시를 덧붙입니다.
      title: `${t('exportPasses.title', { name: item.name, max: formatNumber(pass.maxElevation, 0) })}${pass.visible ? ` · ${t('passes.visible')}` : ''}`,
      // 설명: 나타나는 방위, 최고점 시각, 사라지는 방위
      description: t('exportPasses.description', {
        aos: formatNumber(pass.aosAzimuth, 0),
        peak: formatUtc(pass.maxAt),
        los: formatNumber(pass.losAzimuth, 0),
      }),
      location: siteName,
    })),
  )
  downloadText(filename, toIcs(events, { productId: '-//Beyond the Quasar//Pass schedule//KO' }), 'text/calendar;charset=utf-8')
}
</script>

<template>
  <button type="button" class="export" :disabled="!count" @click="download">{{ t('exportPasses.button', { n: count }) }}</button>
</template>

<style scoped>
/* 밑줄 친 글자처럼 보이는 단추 */
.export {
  min-height: 2rem;
  padding: 0;
  background: none;
  border: 0;
  color: var(--ink);
  font-size: 0.75rem;
  text-decoration: underline;
  cursor: pointer;
}

/* 내보낼 통과가 없을 때: 흐리게, 밑줄 없이 */
.export:disabled {
  color: var(--muted);
  cursor: default;
  text-decoration: none;
}
</style>
