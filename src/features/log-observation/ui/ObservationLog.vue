<script setup lang="ts">
// 관측 일지: 왼쪽은 기록을 남기는 폼, 오른쪽은 남긴 기록 목록입니다.
import { symSharpClose } from '@quasar/extras/material-symbols-sharp'
// useId: 겹치지 않는 id를 만들어 줍니다(label과 input을 잇는 데 씀).
import { ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'

import { useObserver } from '@/entities/observer'
import { downloadText, formatUtc, toCsv } from '@/shared/lib'

import { useObservationLog } from '../model/log'

// targetName: 지금 고른 관측 대상의 이름
const { targetName } = defineProps<{ targetName: string }>()

const { t } = useI18n()
const observer = useObserver()
const log = useObservationLog()

// 시상(1~5). 가운데 값 3에서 시작합니다.
const seeing = ref(3)
// 메모 입력값
const note = ref('')
// 화면 낭독기에 읽어 줄 "저장했습니다" 안내
const status = ref('')

// 시상 슬라이더의 id. 대상 이름으로 직접 만들던 것을 useId로 바꿔, 이름이 같거나 특수 문자뿐이어도 겹치지 않습니다.
const seeingId = useId()

// 관측 일지를 CSV로 내려받습니다(이 브라우저에만 있는 기록을 따로 보관할 때).
function exportCsv(): void {
  // 기록마다 한 줄: 시각, 대상, 관측지, 시상, 메모
  const rows = log.entries.map((entry) => [
    formatUtc(new Date(entry.loggedAt), true),
    entry.targetName,
    t(`sites.${entry.siteId}`),
    entry.seeing,
    entry.note,
  ])
  // 첫 줄은 칸 이름
  const header = [t('log.csv.time'), t('log.csv.target'), t('log.csv.site'), t('log.csv.seeing'), t('log.csv.note')]
  // 파일 이름에 오늘 날짜(YYYY-MM-DD)를 넣습니다.
  downloadText(`observation-log-${new Date().toISOString().slice(0, 10)}.csv`, toCsv([header, ...rows]), 'text/csv;charset=utf-8')
}

// 폼 제출: 기록을 더하고 메모칸을 비웁니다.
function save(): void {
  log.add({ targetName, siteId: observer.siteId, seeing: seeing.value, note: note.value.trim() })
  note.value = ''
  status.value = t('log.saved')
}
</script>

<template>
  <div class="log">
    <!-- q-form: 안의 입력칸 규칙(rules)을 모두 통과해야 submit이 납니다. greedy는 첫 오류에서 멈추지 않고 전부 검사합니다. -->
    <q-form class="log__form" greedy @submit.prevent="save">
      <p class="log__target">
        <span class="label-mono">{{ t('log.target') }}</span> <strong>{{ targetName }}</strong>
      </p>
      <div>
        <!-- label의 for와 input의 id를 같게 해 둘을 잇습니다. -->
        <label :for="seeingId" class="label-mono">{{ t('log.seeing') }}</label>
        <!-- v-model.number: 입력값(글자)을 숫자로 바꿔 받습니다. -->
        <input
          :id="seeingId"
          v-model.number="seeing"
          type="range"
          min="1"
          max="5"
          step="1"
          class="log__range"
          :aria-valuetext="String(seeing)"
        />
      </div>
      <!-- lazy-rules="ondemand": 타자 중에는 검사하지 않고 제출할 때만 검사합니다. 규칙은 "참이면 통과, 글자면 그 글자가 오류 문구"입니다. -->
      <q-input
        v-model="note"
        type="textarea"
        rows="2"
        maxlength="200"
        :label="t('log.note')"
        lazy-rules="ondemand"
        :rules="[(value: string) => value.trim().length > 0 || t('log.noteRequired')]"
        outlined
        square
        dense
      />
      <q-btn type="submit" color="primary" unelevated square no-caps :label="t('log.save')" class="log__save" />
      <!-- 눈에는 안 보이고(sr-only) 화면 낭독기만 읽는 저장 안내 -->
      <p class="sr-only" role="status">{{ status }}</p>
    </q-form>

    <p v-if="!log.entries.length" class="log__empty">{{ t('log.empty') }}</p>
    <!-- 넓은 화면에서 .log는 두 칸 격자입니다. 내보내기 단추와 목록을 한 칸에 함께 두려고 div로 묶습니다. -->
    <div v-else class="log__records">
      <div class="log__actions">
        <button type="button" class="log__export" @click="exportCsv">{{ t('log.exportCsv') }}</button>
      </div>
      <ol class="log__list">
        <li v-for="entry in log.entries" :key="entry.id" class="log__entry">
          <div>
            <strong>{{ entry.targetName }}</strong>
            <span class="log__meta"
              >{{ formatUtc(new Date(entry.loggedAt), true) }} · {{ t(`sites.${entry.siteId}`) }} · {{ entry.seeing }}/5</span
            >
            <p class="log__note">{{ entry.note }}</p>
          </div>
          <!-- 아이콘만 있는 단추라 aria-label로 이름을 줍니다. -->
          <q-btn
            flat
            dense
            square
            :icon="symSharpClose"
            :aria-label="t('log.remove', { name: entry.targetName })"
            class="log__remove"
            @click="log.remove(entry.id)"
          />
        </li>
      </ol>
    </div>
  </div>
</template>

<style scoped>
/* 좁은 화면: 한 칸. minmax(0, 1fr)은 긴 내용이 칸을 밀어 넓히지 못하게 합니다. */
.log {
  display: grid;
  gap: 1.5rem;
  grid-template-columns: minmax(0, 1fr);
}

/* 넓은 화면: 폼과 목록을 두 칸으로 */
@media (width >= 900px) {
  .log {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
  }
}

/* 폼: 세로로 쌓기 */
.log__form {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

/* 대상 이름 줄 */
.log__target {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  margin: 0;
}

/* 시상 슬라이더. accent-color로 손잡이·채움 색을 신호색으로 바꿉니다. */
.log__range {
  display: block;
  width: 100%;
  min-height: 2rem;
  accent-color: var(--signal);
}

/* 저장 단추(누르는 높이 44px) */
.log__save {
  min-height: 2.75rem;
}

/* 내보내기 단추를 오른쪽 끝으로 */
.log__actions {
  display: flex;
  justify-content: flex-end;
}

/* 밑줄 글자 모양의 내보내기 단추 */
.log__export {
  min-height: 2rem;
  padding: 0;
  background: none;
  border: 0;
  color: var(--ink);
  font-size: 0.75rem;
  text-decoration: underline;
  cursor: pointer;
}

/* 기록이 없을 때의 안내 */
.log__empty {
  margin: 0;
  color: var(--muted);
}

/* 목록 기본 모양 지우기 */
.log__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

/* 기록 한 줄: 내용은 왼쪽, 지우기 단추는 오른쪽 */
.log__entry {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 0;
  border-top: 1px solid var(--line);
}

/* 시각·관측지·시상(작은 고정폭 글자) */
.log__meta {
  display: block;
  font: 400 0.75rem var(--font-mono);
  color: var(--muted);
}

/* 메모. overflow-wrap: anywhere로 띄어쓰기 없는 긴 글도 줄바꿈합니다. */
.log__note {
  margin: 0.25rem 0 0;
  font-size: 0.875rem;
  overflow-wrap: anywhere;
}

/* 지우기 단추(줄어들지 않게 고정 크기) */
.log__remove {
  width: 2.5rem;
  height: 2.5rem;
  flex: none;
}
</style>
