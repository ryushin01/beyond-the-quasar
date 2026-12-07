<script setup lang="ts">
// 마우스를 올리면 글자가 기호로 뒤섞였다가 원래대로 돌아오는 글입니다.
// useEventListener: 이벤트를 걸고, 컴포넌트가 사라지거나 대상이 바뀌면 알아서 풀어 줍니다.
import { useEventListener } from '@vueuse/core'
// useTemplateRef: 템플릿의 ref="이름" 요소를 가져오는 Vue 3.5 방식입니다
import { computed, onBeforeUnmount, useTemplateRef, watch } from 'vue'

import { scramble, useMotionPreference } from '@/shared/motion'

// Vue 3.5부터는 props를 구조 분해해도 반응성이 유지됩니다(컴파일러가 text를 props.text로 바꿔 줌).
const { text } = defineProps<{ text: string }>()

const { enabled } = useMotionPreference()
// 바깥 <span>
const root = useTemplateRef<HTMLElement>('root')
// 눈에 보이는 글자 <span>(뒤섞이는 쪽)
const visual = useTemplateRef<HTMLElement>('visual')
// 진행 중인 효과를 멈추는 함수
let cancel: (() => void) | undefined

// 효과를 시작합니다.
function play(): void {
  // 모션이 꺼져 있거나 요소가 아직 없으면 하지 않습니다.
  if (!enabled.value || !visual.value) return
  // 전 효과가 끝나기 전에 다시 올렸다면 먼저 멈춥니다.
  cancel?.()
  cancel = scramble(visual.value, text)
}

// 마우스 올림을 감지할 대상: 이 글을 감싼 링크나 단추가 있으면 그것(글자 밖 여백에서도 반응), 없으면 자신
const host = computed(() => root.value?.closest<HTMLElement>('a, button') ?? root.value)
// host가 생기면 이벤트를 걸고, 컴포넌트가 사라지면 자동으로 풉니다.
useEventListener(host, 'pointerenter', play)

// 사라지기 전에 진행 중인 효과를 멈춥니다.
onBeforeUnmount(() => cancel?.())

// 글이 바뀌면(언어 전환 등) 효과를 멈추고 새 글자로 맞춥니다.
// 구조 분해한 prop을 watch에 넘길 때는 () => text 처럼 함수로 감싸야 변화를 추적합니다.
watch(
  () => text,
  (next) => {
    cancel?.()
    if (visual.value) visual.value.textContent = next
  },
)
</script>

<template>
  <span ref="root" class="inline-block">
    <!-- 화면 낭독기용: 뒤섞이지 않는 원래 글 -->
    <span class="sr-only">{{ text }}</span>
    <!-- 눈에 보이는 글: 뒤섞이는 동안 낭독기가 기호를 읽지 않게 숨깁니다. -->
    <span ref="visual" aria-hidden="true">{{ text }}</span>
  </span>
</template>
