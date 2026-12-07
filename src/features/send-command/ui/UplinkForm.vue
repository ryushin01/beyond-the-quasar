<script setup lang="ts">
// 위성에 명령을 보내는 폼(시뮬레이션)과 보낸 명령 기록입니다. 실제 위성과는 연결되지 않습니다.
import { symSharpArrowDropDown } from '@quasar/extras/material-symbols-sharp'
import { useQuasar } from 'quasar'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { formatUtc } from '@/shared/lib'

import { COMMANDS, useCommandLog, useSendCommand, type CommandType } from '../model/commands'

// noradId·satelliteName: 대상 위성, rangeKm: 교신 가능하면 거리(km), 아니면 null
const { noradId, satelliteName, rangeKm } = defineProps<{
  noradId: number
  satelliteName: string
  rangeKm: number | null
}>()

const { t } = useI18n()
const $q = useQuasar()
const log = useCommandLog()
// mutate: 보내기 실행, isPending: 보내는 중인지
const { mutate, isPending } = useSendCommand()

// 고른 명령
const command = ref<CommandType>('ping')
// 메모
const note = ref('')
// 안전 모드 확인 대화상자가 열려 있는지
const confirming = ref(false)

// 선택 상자의 선택지(언어가 바뀌면 이름도 바뀜)
const options = computed(() => COMMANDS.map((value) => ({ value, label: t(`commands.${value}`) })))

// 같은 순간의 두 번째 제출(빠른 더블 클릭·엔터 연타)을 막는 잠금입니다.
// 지금의 Vue Query는 isPending을 바로 바꾸지만, 그 동작에만 기대지 않도록 함께 둡니다.
// 화면에 보일 값이 아니라서 ref가 아닌 일반 변수입니다.
let sending = false

// 명령을 보냅니다.
function send(): void {
  if (sending || isPending.value) return
  sending = true
  // 응답을 기다리는 사이 사용자가 다른 위성·명령을 고를 수 있으므로, 보낸 순간의 값을 따로 잡아 둡니다.
  const name = satelliteName
  const type = command.value
  mutate(
    { noradId, satelliteName: name, command: type, note: note.value.trim(), rangeKm },
    {
      // 성공: 메모를 비우고 알림을 띄웁니다.
      onSuccess: (result) => {
        note.value = ''
        $q.notify({
          message:
            result.state === 'ack'
              ? t('uplink.sent', { name, command: t(`commands.${type}`), ms: result.latencyMs ?? 0 })
              : t('uplink.queued', { name }),
          color: result.state === 'ack' ? 'primary' : 'warning',
          textColor: result.state === 'ack' ? 'white' : 'black',
          position: 'bottom-right',
          timeout: 4000,
        })
      },
      // 성공이든 실패든 끝나면 잠금을 풉니다(폼이 화면에 계속 남아 있으므로).
      onSettled: () => {
        sending = false
      },
    },
  )
}

// 폼 제출: 안전 모드는 되돌리기 어려운 명령이라 한 번 더 확인하고, 나머지는 바로 보냅니다.
function onSubmit(): void {
  if (command.value === 'safe-mode') confirming.value = true
  else send()
}
</script>

<template>
  <div class="uplink">
    <!-- 시뮬레이션임을 알리는 안내 -->
    <p class="uplink__notice">{{ t('uplink.notice') }}</p>
    <q-form class="uplink__form" @submit.prevent="onSubmit">
      <p class="uplink__target">
        <span class="label-mono">{{ t('uplink.target') }}</span> <strong>{{ satelliteName }}</strong>
      </p>
      <q-select
        v-model="command"
        :options="options"
        :label="t('uplink.command')"
        :dropdown-icon="symSharpArrowDropDown"
        emit-value
        map-options
        dense
        outlined
        square
      />
      <q-input v-model="note" :label="t('uplink.note')" :hint="t('uplink.noteHint')" maxlength="80" dense outlined square />
      <!-- 보내는 중에는 로딩 표시와 함께 단추를 꺼 둡니다. -->
      <q-btn
        type="submit"
        color="primary"
        unelevated
        square
        no-caps
        class="uplink__send"
        :loading="isPending"
        :disable="isPending"
        :label="t('uplink.send')"
      />
    </q-form>

    <!-- 보낸 명령 기록 -->
    <div class="uplink__log">
      <header class="uplink__log-head">
        <h3 class="uplink__h">{{ t('uplink.log') }}</h3>
        <button v-if="log.entries.length" type="button" class="uplink__clear" @click="log.clear()">{{ t('uplink.clear') }}</button>
      </header>
      <p v-if="!log.entries.length" class="uplink__empty">{{ t('uplink.logEmpty') }}</p>
      <ol v-else class="uplink__list">
        <li v-for="entry in log.entries" :key="entry.id" class="uplink__entry">
          <span class="uplink__time">{{ formatUtc(new Date(entry.sentAt)) }}</span>
          <span class="uplink__body"
            >{{ entry.satelliteName }} · {{ t(`commands.${entry.command}`)
            }}<template v-if="entry.note"> · {{ entry.note }}</template></span
          >
          <span class="uplink__state" :class="{ 'uplink__state--queued': entry.state === 'queued' }">
            {{ entry.state === 'ack' ? `${t('uplink.stateAck')} ${entry.latencyMs}ms` : t('uplink.stateQueued') }}
          </span>
        </li>
      </ol>
    </div>

    <!-- 안전 모드 확인 대화상자. v-close-popup: 누르면 대화상자를 닫는 Quasar 지시문입니다. -->
    <q-dialog v-model="confirming" :aria-label="t('uplink.confirmTitle')">
      <q-card class="uplink__dialog" square>
        <q-card-section>
          <h3 class="uplink__h uplink__h--big">{{ t('uplink.confirmTitle') }}</h3>
          <p class="uplink__confirm">{{ t('uplink.confirmBody', { name: satelliteName }) }}</p>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn v-close-popup flat no-caps :label="t('uplink.cancel')" />
          <q-btn v-close-popup unelevated no-caps color="primary" :label="t('uplink.confirm')" @click="send" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<style scoped>
/* 전체: 세로로 쌓기 */
.uplink {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
  padding: 1rem;
}

/* 시뮬레이션 안내(왼쪽 경고색 세로줄) */
.uplink__notice {
  margin: 0;
  padding: 0.5rem 0.625rem;
  border-left: 3px solid var(--alert);
  font-size: 0.8125rem;
  line-height: 1.4;
}

/* 폼: 세로로 쌓기 */
.uplink__form {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}

/* 대상 위성 줄 */
.uplink__target {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  margin: 0;
  font-size: 0.875rem;
}

/* 전송 단추(누르는 높이 44px) */
.uplink__send {
  min-height: 2.75rem;
}

/* 기록 제목 줄: 제목은 왼쪽, 지우기는 오른쪽 */
.uplink__log-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.375rem;
}

/* 작은 제목 */
.uplink__h {
  margin: 0;
  font: 600 0.8125rem var(--font-sans);
  letter-spacing: 0;
}

/* 대화상자 제목은 크게 */
.uplink__h--big {
  font-size: 1.125rem;
  line-height: 1.4;
}

/* 확인 문구 */
.uplink__confirm {
  margin: 0.5rem 0 0;
}

/* 기록 지우기(밑줄 글자) */
.uplink__clear {
  min-height: 2rem;
  background: none;
  border: 0;
  color: var(--ink);
  font-size: 0.75rem;
  text-decoration: underline;
  cursor: pointer;
}

/* 기록이 없을 때 */
.uplink__empty {
  margin: 0;
  color: var(--muted);
  font-size: 0.8125rem;
}

/* 기록 목록: 14rem을 넘으면 안에서 스크롤 */
.uplink__list {
  margin: 0;
  padding: 0;
  list-style: none;
  max-height: 14rem;
  overflow-y: auto;
}

/* 기록 한 줄: 시각(왼쪽 칸) + 내용(오른쪽 칸)의 두 칸 격자 */
.uplink__entry {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0 0.625rem;
  padding: 0.375rem 0;
  border-top: 1px solid var(--line);
  font-size: 0.75rem;
  line-height: 1.4;
}

/* 시각 */
.uplink__time {
  font-family: var(--font-mono);
  color: var(--muted);
}

/* 상태는 오른쪽 칸의 다음 줄에 */
.uplink__state {
  grid-column: 2;
  font-family: var(--font-mono);
  color: var(--signal-text);
}

/* 대기 중이면 경고색 */
.uplink__state--queued {
  color: var(--alert);
}

/* 대화상자 폭 */
.uplink__dialog {
  width: min(26rem, 92vw);
}
</style>
