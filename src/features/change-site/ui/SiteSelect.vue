<script setup lang="ts">
// 관측지를 고르는 선택 상자입니다. 맨 끝의 "현재 위치"를 고르면 브라우저에 위치를 묻습니다.
// Quasar 선택 상자의 화살표 아이콘(SVG 글자)
import { symSharpArrowDropDown } from '@quasar/extras/material-symbols-sharp'
// useQuasar: 알림(notify) 같은 Quasar 기능을 꺼내 씁니다.
import { useQuasar } from 'quasar'
import { computed, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { HERE_ID, SITES, useObserver } from '@/entities/observer'
import { MINUTE_MS } from '@/shared/lib'

// label: 선택 상자 위에 보일 이름
defineProps<{ label: string }>()

const { t } = useI18n()
const $q = useQuasar()
const observer = useObserver()
// 위치를 기다리는 중인지(선택 상자에 로딩 표시)
const locating = ref(false)
// 위치 요청 번호입니다. 기다리는 사이 다른 관측지를 고르면 번호를 올려,
// 늦게 도착한 위치가 그 선택을 덮어쓰지 못하게 합니다("가장 최근 요청만 유효" 패턴).
let request = 0

// 선택지 목록: 미리 넣어 둔 관측지들 + "현재 위치". 언어가 바뀌면 이름도 다시 계산됩니다.
const options = computed(() => [
  ...SITES.map((site) => ({ value: site.id, label: t(`sites.${site.id}`) })),
  { value: HERE_ID, label: t('sites.here') },
])

// 브라우저 위치를 묻습니다. 거부하거나 받지 못하면 이전 관측지를 그대로 둡니다.
function locate(): void {
  // 위치 기능이 없는 브라우저면 알림만 보여 줍니다.
  if (!('geolocation' in navigator)) {
    $q.notify({ message: t('sites.hereUnsupported'), position: 'bottom', timeout: 3500 })
    return
  }
  // 이번 요청의 번호를 기억합니다(++request는 먼저 올린 뒤 그 값을 씀).
  const id = ++request
  locating.value = true
  navigator.geolocation.getCurrentPosition(
    // 성공했을 때
    (position) => {
      // 그 사이 다른 요청·선택이 있었다면 이 결과는 버립니다.
      if (id !== request) return
      locating.value = false
      observer.setHere({ latitude: position.coords.latitude, longitude: position.coords.longitude })
    },
    // 실패했을 때(거부, 시간 초과 등)
    () => {
      if (id !== request) return
      locating.value = false
      $q.notify({ message: t('sites.hereError'), position: 'bottom', timeout: 3500 })
    },
    // 관측에는 1 km 정도면 충분하므로 정밀 측위(GPS)를 쓰지 않고, 10분 안에 잰 위치는 다시 씁니다.
    { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * MINUTE_MS },
  )
}

// 기다리는 사이 이 컴포넌트가 사라지면(화면 이동), 늦게 온 위치가 다른 화면의 선택을 덮어쓰지 않게 요청을 버립니다.
onBeforeUnmount(() => {
  request += 1
})

// v-model에 연결할 "읽고 쓰는 computed"입니다. 읽을 때는 스토어 값을, 쓸 때는 아래 규칙을 따릅니다.
const model = computed({
  get: () => observer.siteId,
  set: (value: string) => {
    // "현재 위치"는 바로 바꾸지 않고 위치부터 묻습니다.
    if (value === HERE_ID) return locate()
    // 다른 관측지를 골랐으면, 기다리던 위치 요청은 버립니다.
    request += 1
    locating.value = false
    observer.siteId = value
  },
})

// [템플릿 참고] q-select의 emit-value + map-options: 선택지는 { value, label } 객체지만 v-model에는 value만 오가게 합니다.
</script>

<template>
  <q-select
    v-model="model"
    :options="options"
    :label="label"
    :dropdown-icon="symSharpArrowDropDown"
    :loading="locating"
    emit-value
    map-options
    dense
    outlined
    square
    options-dense
  />
</template>
