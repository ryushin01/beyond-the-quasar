<script setup lang="ts">
// 관측 일지: 왼쪽은 기록을 남기는 폼, 오른쪽은 남긴 기록 목록입니다.
import { symSharpClose } from '@quasar/extras/material-symbols-sharp'
// useId: 겹치지 않는 id를 만들어 줍니다(label과 input을 잇는 데 씀).
import { ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'

import { HERE_ID, SITES, useObserver } from '@/entities/observer'
import { downloadText, formatUtc, parseCsv, toCsv } from '@/shared/lib'

import { type ObservationEntry, useObservationLog } from '../model/log'

// targetName: 지금 고른 관측 대상의 이름
const { targetName } = defineProps<{ targetName: string }>()

// availableLocales: 가져오기에서 관측지 이름을 한국어·영어 어느 쪽으로 내보낸 파일이든 알아보려고 씁니다.
const { t, availableLocales } = useI18n()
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

// 가져오기 결과 안내(눈에도 보임)
const importStatus = ref('')

// 내보낸 파일의 시각 칸 모양(formatUtc의 날짜 포함 형식): 2026-12-14 10:00:00Z
const TIME_PATTERN = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})Z$/

// CSV의 한 줄을 기록으로 바꿉니다. 이 일지의 형식이 아니면 null(그 줄은 버림).
function toEntry(row: string[], siteIds: Map<string, string>): Omit<ObservationEntry, 'id'> | null {
  const [time = '', target = '', site = '', seeingText = '', memo = ''] = row
  const matched = TIME_PATTERN.exec(time)
  const siteId = siteIds.get(site)
  const value = Number(seeingText)
  // 외부 입력이므로 칸마다 검사합니다: 시각 모양, 아는 관측지, 시상 1~5의 정수, 빈 대상 금지
  if (!matched || !siteId || !target || !Number.isInteger(value) || value < 1 || value > 5) return null
  const loggedAt = `${matched[1]}T${matched[2]}.000Z`
  // 모양은 맞아도 없는 날짜(13월 등)면 버립니다.
  if (Number.isNaN(Date.parse(loggedAt))) return null
  // 메모는 폼과 같은 200자 한도로 자릅니다(저장소가 파일 하나로 부풀지 않게).
  return { loggedAt, targetName: target.slice(0, 200), siteId, seeing: value, note: memo.slice(0, 200) }
}

// 내보낸 CSV를 다시 읽어 기록에 합칩니다(브라우저를 바꾸거나 저장소를 지운 뒤 되살릴 때). 파일은 이 브라우저 안에서만 읽습니다.
async function importCsv(event: Event): Promise<void> {
  const input = event.target
  if (!(input instanceof HTMLInputElement)) return
  const file = input.files?.[0]
  if (!file) return
  // 관측지 칸은 이름으로 내보냈으므로 "이름 → 번호" 표를 모든 언어로 만들어 되찾습니다. 번호 그대로 적힌 파일도 받습니다.
  const siteIds = new Map<string, string>()
  for (const id of [...SITES.map((item) => item.id), HERE_ID]) {
    siteIds.set(id, id)
    for (const locale of availableLocales) siteIds.set(t(`sites.${id}`, {}, { locale }), id)
  }
  const rows = parseCsv(await file.text())
  // 첫 줄(칸 이름)은 시각 모양이 아니라서 toEntry가 알아서 걸러 냅니다.
  const valid = rows.map((row) => toEntry(row, siteIds)).filter((entry) => entry !== null)
  if (!valid.length) importStatus.value = t('log.importInvalid')
  else {
    const added = log.importEntries(valid)
    importStatus.value = added ? t('log.imported', { n: added }) : t('log.importNone')
  }
  // 같은 파일을 다시 골라도 change가 나도록 고른 값을 비웁니다.
  input.value = ''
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

    <!-- 넓은 화면에서 .log는 두 칸 격자입니다. 가져오기·내보내기와 목록을 한 칸에 함께 두려고 div로 묶습니다. -->
    <div class="log__records">
      <div class="log__io">
        <!-- 가져오기 결과. 처음부터 있는 role="status" 영역의 글자만 바꿔야 화면 낭독기가 읽습니다. -->
        <p class="log__io-status" role="status">{{ importStatus }}</p>
        <div class="log__actions">
          <!-- 파일 입력은 모양을 바꾸기 어려워 숨기고(sr-only) label을 단추처럼 보이게 합니다. 키보드 초점은 입력이 받습니다. -->
          <label class="log__export log__import">
            {{ t('log.importCsv') }}
            <input type="file" accept=".csv,text/csv" class="sr-only" @change="importCsv" />
          </label>
          <!-- 내보낼 기록이 있을 때만 보입니다. -->
          <button v-if="log.entries.length" type="button" class="log__export" @click="exportCsv">{{ t('log.exportCsv') }}</button>
        </div>
      </div>
      <p v-if="!log.entries.length" class="log__empty">{{ t('log.empty') }}</p>
      <ol v-else class="log__list">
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

/* 가져오기 결과 안내(왼쪽)와 가져오기·내보내기 단추(오른쪽)를 한 줄에 */
.log__io {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.25rem 1rem;
}

/* 결과 안내. 비어 있을 때도 자리를 지켜 단추가 오른쪽 끝에 머뭅니다. */
.log__io-status {
  flex: 1;
  margin: 0;
  color: var(--muted);
  font-size: 0.75rem;
}

/* 가져오기·내보내기 단추를 오른쪽 끝으로 */
.log__actions {
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
}

/* 가져오기는 label이라 단추와 같은 높이·정렬을 직접 줍니다. */
.log__import {
  display: inline-flex;
  align-items: center;
}

/* 숨긴 파일 입력에 키보드 초점이 오면 label에 초점 테두리를 보입니다(outline을 지우지 않음). */
.log__import:focus-within {
  outline: 2px solid var(--signal);
  outline-offset: 2px;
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
