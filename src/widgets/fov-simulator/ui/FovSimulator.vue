<script setup lang="ts">
// 딥스카이 화각 시뮬레이터입니다. 망원경 초점거리와 카메라 센서 크기를 넣으면,
// 고른 천체(성운·은하·성단)가 사진 한 장에 얼마만 하게 담기는지 그림으로 미리 보여 줍니다.
// 사진을 쓰지 않고 SVG 도형으로만 그리므로 인터넷이 끊겨도 동작합니다.
import { symSharpArrowDropDown } from '@quasar/extras/material-symbols-sharp'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import {
  clampTo,
  fieldOfView,
  FOCAL_RANGE,
  formatAngle,
  framing,
  SENSOR_FORMATS,
  SENSOR_RANGE,
  type DeepSkyTarget,
  type SensorFormatId,
} from '@/entities/sky'
import { isBoolean, isFiniteNumber, isOneOf, isRecordOf, readStorage, writeStorage } from '@/shared/lib'
import { DataRow, ToggleChip } from '@/shared/ui'

// target: 미리 볼 천체. 관측 화면의 대상 목록에서 고른 것이 넘어옵니다.
const { target } = defineProps<{ target: DeepSkyTarget }>()

const { t } = useI18n()

// 센서 선택지의 이름: 정해진 규격 네 가지 + 직접 입력
type SensorChoice = SensorFormatId | 'custom'
const SENSOR_CHOICES: readonly SensorChoice[] = [...SENSOR_FORMATS.map((format) => format.id), 'custom']

// 저장해 두는 설정의 모양
interface FovSettings {
  focalMm: number
  sensor: SensorChoice
  widthMm: number
  heightMm: number
  portrait: boolean
}

// 저장 키와 기본값(초점거리 1000mm + 풀프레임: 흔한 입문 조합)
const STORAGE_KEY = 'btq:fov'
const DEFAULTS: FovSettings = { focalMm: 1000, sensor: 'full', widthMm: 36, heightMm: 24, portrait: false }

// 저장된 값을 읽습니다. 형식이 다르면(손상·예전 형식) 기본값으로 시작합니다.
const saved = readStorage<FovSettings>(
  STORAGE_KEY,
  DEFAULTS,
  isRecordOf<FovSettings>({
    focalMm: isFiniteNumber,
    sensor: isOneOf(SENSOR_CHOICES),
    widthMm: isFiniteNumber,
    heightMm: isFiniteNumber,
    portrait: isBoolean,
  }),
)

// 입력칸에 묶인 값. 입력 중에는 빈 값이나 범위 밖 숫자일 수 있어(q-input은 글자·숫자·null을 줌) 그대로 두고,
// 계산에는 아래의 "범위 안으로 맞춘 값"을 씁니다. 입력 중인 글자를 고쳐 쓰지 않으려는 것입니다.
const focalInput = ref<string | number | null>(saved.focalMm)
const widthInput = ref<string | number | null>(saved.widthMm)
const heightInput = ref<string | number | null>(saved.heightMm)
const sensor = ref<SensorChoice>(saved.sensor)
// 세로 구도(카메라를 90도 돌림)인지
const portrait = ref(saved.portrait)

// 계산에 쓰는 초점거리(mm)
const focalMm = computed(() => clampTo(focalInput.value, FOCAL_RANGE, DEFAULTS.focalMm))

// 계산에 쓰는 센서 크기(mm). 규격을 골랐으면 그 값을, 직접 입력이면 입력칸의 값을 씁니다.
const sensorSize = computed(() => {
  const preset = SENSOR_FORMATS.find((format) => format.id === sensor.value)
  const width = preset?.widthMm ?? clampTo(widthInput.value, SENSOR_RANGE, DEFAULTS.widthMm)
  const height = preset?.heightMm ?? clampTo(heightInput.value, SENSOR_RANGE, DEFAULTS.heightMm)
  // 세로 구도면 가로와 세로를 바꿉니다.
  return portrait.value ? { width: height, height: width } : { width, height }
})

// 규격을 고르면 직접 입력칸에도 그 크기를 채워 둡니다. 이어서 '직접 입력'으로 바꿨을 때 그 값에서 고칠 수 있습니다.
watch(sensor, (id) => {
  const preset = SENSOR_FORMATS.find((format) => format.id === id)
  if (!preset) return
  widthInput.value = preset.widthMm
  heightInput.value = preset.heightMm
})

// 설정이 바뀔 때마다 저장합니다(다음에 열어도 내 장비가 그대로).
watch([focalMm, sensor, sensorSize, portrait], () => {
  // 저장할 때는 구도를 돌리기 전의 가로·세로로 되돌려 둡니다.
  const { width, height } = sensorSize.value
  writeStorage(STORAGE_KEY, {
    focalMm: focalMm.value,
    sensor: sensor.value,
    widthMm: portrait.value ? height : width,
    heightMm: portrait.value ? width : height,
    portrait: portrait.value,
  } satisfies FovSettings)
})

// 센서 선택 상자의 선택지
const sensorOptions = computed(() => SENSOR_CHOICES.map((id) => ({ value: id, label: t(`fov.sensors.${id}`) })))

// 화각(도). clampTo가 0보다 큰 값만 내주므로 null이 될 일은 없지만, 타입을 좁히려고 기본 화각을 둡니다.
const fov = computed(
  () => fieldOfView(focalMm.value, sensorSize.value.width, sensorSize.value.height) ?? { width: 1, height: 1, diagonal: 1 },
)
// 대상이 화면에 차는 정도와 판정
const frame = computed(() => framing(target.sizeArcmin, fov.value))
// 차지하는 비율을 백분율 글자로(넘치면 100%를 넘음)
const fillPercent = computed(() => Math.round(frame.value.fill * 100))

// 대상의 겉보기 크기 글자: "190′ × 60′", 크기가 없으면 "점광원"
const targetSize = computed(() =>
  target.sizeArcmin ? `${formatAngle(target.sizeArcmin[0] / 60)} × ${formatAngle(target.sizeArcmin[1] / 60)}` : t('fov.point'),
)

// ── 미리보기 그림의 좌표 계산 ──────────────────────────────────────────
// SVG 좌표계의 크기와 가운데, 그림이 쓸 수 있는 영역(가장자리 여백 제외)
const VIEW = { width: 400, height: 300 } as const
const CENTER = { x: VIEW.width / 2, y: VIEW.height / 2 } as const
const AREA = { width: 360, height: 260 } as const
// 보름달의 겉보기 지름(도). 크기를 가늠하는 기준으로 함께 그립니다.
const MOON_DEG = 0.52
// 대상이 화면보다 클 때, 대상 둘레에 둘 여백 배율
const TARGET_MARGIN = 1.15

// 1도가 몇 px인지. 화면 틀과 대상 가운데 더 큰 쪽이 그림 영역에 꽉 차도록 정합니다.
// 그래서 대상이 화면보다 크면 틀이 작아지고(대상이 넘침), 대상이 작으면 틀이 꽉 찹니다.
const scale = computed(() => {
  const [major, minor] = target.sizeArcmin ?? [0, 0]
  const extentX = Math.max(fov.value.width, (major / 60) * TARGET_MARGIN)
  const extentY = Math.max(fov.value.height, (minor / 60) * TARGET_MARGIN)
  return Math.min(AREA.width / extentX, AREA.height / extentY)
})

// 화면 틀(센서가 담는 범위)의 사각형
const frameRect = computed(() => {
  const width = fov.value.width * scale.value
  const height = fov.value.height * scale.value
  return { x: CENTER.x - width / 2, y: CENTER.y - height / 2, width, height }
})

// 틀 바깥을 어둡게 덮는 도형. 큰 사각형 안에 틀 모양 구멍을 뚫습니다(fill-rule="evenodd"가 겹친 부분을 비움).
const shadePath = computed(() => {
  const { x, y, width, height } = frameRect.value
  return `M0 0H${VIEW.width}V${VIEW.height}H0Z M${x} ${y}h${width}v${height}h${-width}Z`
})

// 대상 타원의 반지름(px). 너무 작으면 보이지 않으므로 1.5px보다 작게 그리지 않습니다.
const MIN_RADIUS = 1.5
const targetRadius = computed(() => {
  const [major, minor] = target.sizeArcmin ?? [0, 0]
  return {
    x: Math.max(MIN_RADIUS, (major / 60 / 2) * scale.value),
    y: Math.max(MIN_RADIUS, (minor / 60 / 2) * scale.value),
  }
})
// 보름달 원의 반지름(px)
const moonRadius = computed(() => (MOON_DEG / 2) * scale.value)

// 성단을 이루는 별들의 자리. 대상 이름으로 씨앗을 만들어, 같은 성단은 언제 그려도 같은 모양입니다(Math.random을 쓰지 않음).
const STAR_COUNT = 46
const clusterStars = computed(() => {
  // 이름의 글자 코드로 씨앗을 만듭니다.
  let seed = [...target.id].reduce((sum, char) => sum * 31 + char.charCodeAt(0), 7) >>> 0
  // 선형 합동 생성기(LCG): 0~1 사이의 "정해진 순서의" 난수를 냅니다.
  const next = () => {
    seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0
    return seed / 4_294_967_296
  }
  return Array.from({ length: STAR_COUNT }, () => {
    // 가운데에 몰리도록 거리를 제곱해 줄이고, 방향은 고르게 뽑습니다.
    const distance = next() ** 1.6
    const angle = next() * Math.PI * 2
    return {
      x: CENTER.x + Math.cos(angle) * distance * targetRadius.value.x,
      y: CENTER.y + Math.sin(angle) * distance * targetRadius.value.y,
      // 별의 크기도 조금씩 다르게
      r: 0.7 + next() * 1.3,
    }
  })
})

// 그림을 글로 요약한 문장(화면 낭독기가 읽고, 그림을 못 보는 환경의 대안)
const summary = computed(() =>
  t('fov.summary', {
    name: target.name,
    width: formatAngle(fov.value.width),
    height: formatAngle(fov.value.height),
    verdict: t(`fov.verdict.${frame.value.verdict}`),
  }),
)
</script>

<template>
  <div class="fov">
    <!-- 왼쪽: 장비 입력 -->
    <div class="fov__inputs">
      <q-input
        v-model="focalInput"
        type="number"
        inputmode="decimal"
        :min="FOCAL_RANGE.min"
        :max="FOCAL_RANGE.max"
        :label="t('fov.focal')"
        suffix="mm"
        outlined
        square
        dense
      />
      <q-select
        v-model="sensor"
        :options="sensorOptions"
        :label="t('fov.sensor')"
        :dropdown-icon="symSharpArrowDropDown"
        emit-value
        map-options
        dense
        outlined
        square
        options-dense
      />
      <!-- 직접 입력을 골랐을 때만 가로·세로 칸이 나옵니다. -->
      <div v-if="sensor === 'custom'" class="fov__custom">
        <q-input
          v-model="widthInput"
          type="number"
          inputmode="decimal"
          :min="SENSOR_RANGE.min"
          :max="SENSOR_RANGE.max"
          :label="t('fov.width')"
          suffix="mm"
          outlined
          square
          dense
        />
        <q-input
          v-model="heightInput"
          type="number"
          inputmode="decimal"
          :min="SENSOR_RANGE.min"
          :max="SENSOR_RANGE.max"
          :label="t('fov.height')"
          suffix="mm"
          outlined
          square
          dense
        />
      </div>
      <ToggleChip :label="t('fov.portrait')" :pressed="portrait" @toggle="portrait = !portrait" />
    </div>

    <!-- 가운데: 미리보기 그림. role="img"와 aria-label로 그림 전체를 한 문장으로 알립니다. -->
    <figure class="fov__figure">
      <svg class="fov__view" :viewBox="`0 0 ${VIEW.width} ${VIEW.height}`" role="img" :aria-label="summary">
        <!-- 대상: 종류마다 다른 도형으로 그립니다(실제 사진이 아니라 크기를 가늠하는 도식). -->
        <g class="fov__target" :class="`fov__target--${target.kind}`">
          <!-- 은하: 흐린 원반과 밝은 중심 -->
          <template v-if="target.kind === 'galaxy'">
            <ellipse :cx="CENTER.x" :cy="CENTER.y" :rx="targetRadius.x" :ry="targetRadius.y" class="fov__halo" />
            <ellipse :cx="CENTER.x" :cy="CENTER.y" :rx="targetRadius.x * 0.55" :ry="targetRadius.y * 0.5" class="fov__disk" />
            <ellipse :cx="CENTER.x" :cy="CENTER.y" :rx="targetRadius.x * 0.16" :ry="targetRadius.y * 0.22" class="fov__core" />
          </template>
          <!-- 성운: 어긋나게 겹친 타원 세 개로 고르지 않은 구름 모양을 냅니다. -->
          <template v-else-if="target.kind === 'nebula'">
            <ellipse :cx="CENTER.x" :cy="CENTER.y" :rx="targetRadius.x" :ry="targetRadius.y" class="fov__halo" />
            <ellipse
              :cx="CENTER.x - targetRadius.x * 0.22"
              :cy="CENTER.y + targetRadius.y * 0.12"
              :rx="targetRadius.x * 0.62"
              :ry="targetRadius.y * 0.7"
              class="fov__disk"
            />
            <ellipse
              :cx="CENTER.x + targetRadius.x * 0.3"
              :cy="CENTER.y - targetRadius.y * 0.18"
              :rx="targetRadius.x * 0.42"
              :ry="targetRadius.y * 0.5"
              class="fov__core"
            />
          </template>
          <!-- 성단: 가운데에 몰린 별들 -->
          <template v-else-if="target.kind === 'cluster'">
            <ellipse :cx="CENTER.x" :cy="CENTER.y" :rx="targetRadius.x" :ry="targetRadius.y" class="fov__halo" />
            <circle v-for="(star, index) in clusterStars" :key="index" :cx="star.x" :cy="star.y" :r="star.r" class="fov__star" />
          </template>
          <!-- 퀘이사: 아주 멀어 점으로만 보이므로 십자 표시 -->
          <template v-else>
            <path :d="`M${CENTER.x - 9} ${CENTER.y}h18M${CENTER.x} ${CENTER.y - 9}v18`" class="fov__cross" />
            <circle :cx="CENTER.x" :cy="CENTER.y" r="2" class="fov__star" />
          </template>
        </g>
        <!-- 보름달 크기의 점선 원: 대상과 화면이 얼마나 큰지 가늠하는 기준 -->
        <circle :cx="CENTER.x" :cy="CENTER.y" :r="moonRadius" class="fov__moon" />
        <!-- 틀 바깥(사진에 담기지 않는 부분)을 어둡게 -->
        <path :d="shadePath" fill-rule="evenodd" class="fov__shade" />
        <!-- 화면 틀: 센서가 담는 범위 -->
        <rect :x="frameRect.x" :y="frameRect.y" :width="frameRect.width" :height="frameRect.height" class="fov__frame" />
      </svg>
      <figcaption class="fov__caption">{{ t('fov.legend') }}</figcaption>
    </figure>

    <!-- 오른쪽: 계산 결과 -->
    <div class="fov__readout">
      <dl class="fov__rows">
        <DataRow :label="t('fov.field')" :value="`${formatAngle(fov.width)} × ${formatAngle(fov.height)}`" />
        <DataRow :label="t('fov.diagonal')" :value="formatAngle(fov.diagonal)" />
        <DataRow :label="t('fov.targetSize')" :value="targetSize" />
        <DataRow :label="t('fov.fill')" :value="frame.verdict === 'point' ? '—' : `${fillPercent}%`" />
      </dl>
      <!-- 판정 문구. 넘칠 때만 경고색 -->
      <p class="fov__verdict" :class="{ 'fov__verdict--alert': frame.verdict === 'overflow' }">
        {{ t(`fov.verdict.${frame.verdict}`) }}
      </p>
      <p class="fov__note">{{ t('fov.note') }}</p>
    </div>
  </div>
</template>

<style scoped>
/* 전체: 좁은 화면에서는 위에서 아래로 쌓습니다. */
.fov {
  display: grid;
  gap: 1.25rem;
  padding: 1rem;
}

/* 입력칸 묶음 */
.fov__inputs {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.75rem;
}

/* 입력칸은 묶음의 폭을 다 씁니다(토글 칩만 글자 폭). */
.fov__inputs > .q-field,
.fov__custom {
  width: 100%;
}

/* 직접 입력: 가로·세로를 나란히 */
.fov__custom {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

/* 그림 묶음 */
.fov__figure {
  margin: 0;
}

/* 미리보기: 밤하늘처럼 늘 검은 바탕. 4:3 비율을 유지하며 폭에 맞춰 줄어듭니다. */
.fov__view {
  display: block;
  width: 100%;
  height: auto;
  border: 1px solid var(--line);
  background: #000;
}

/* 대상의 바깥 흐린 부분 */
.fov__halo {
  fill: rgb(255 255 255 / 10%);
}

/* 대상의 몸통 */
.fov__disk {
  fill: rgb(255 255 255 / 20%);
}

/* 대상의 밝은 중심 */
.fov__core {
  fill: rgb(255 255 255 / 55%);
}

/* 성운은 푸른빛으로(강조색 계열) */
.fov__target--nebula .fov__halo,
.fov__target--nebula .fov__disk {
  fill: rgb(26 63 224 / 38%);
}

/* 별(성단의 별, 퀘이사의 점) */
.fov__star {
  fill: #fff;
}

/* 퀘이사의 십자 표시 */
.fov__cross {
  fill: none;
  stroke: #fff;
  stroke-width: 1;
}

/* 보름달 기준 원: 점선 */
.fov__moon {
  fill: none;
  stroke: rgb(255 255 255 / 45%);
  stroke-width: 1;
  stroke-dasharray: 3 4;
}

/* 틀 바깥을 덮는 어둠 */
.fov__shade {
  fill: rgb(0 0 0 / 62%);
}

/* 화면 틀: 강조색 선. vector-effect로 그림이 줄어도 선 굵기는 그대로 둡니다. */
.fov__frame {
  fill: none;
  stroke: var(--signal);
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}

/* 그림 설명 */
.fov__caption {
  margin-top: 0.5rem;
  color: var(--muted);
  font: 500 0.75rem/1.5 var(--font-mono);
}

/* 결과 목록: DataRow가 자기 여백을 가지므로 목록의 기본 여백을 없앱니다. */
.fov__rows {
  margin: 0;
  border-top: 1px solid var(--line);
}

/* 판정 문구 */
.fov__verdict {
  margin: 1rem 0 0;
  padding: 0 1rem;
  font-weight: 600;
  line-height: 1.5;
}

/* 넘칠 때는 경고색 */
.fov__verdict--alert {
  color: var(--alert);
}

/* 한계 안내 */
.fov__note {
  margin: 0.5rem 0 0;
  padding: 0 1rem;
  color: var(--muted);
  font-size: 0.8125rem;
  line-height: 1.6;
}

/* 넓은 화면: 입력 · 그림 · 결과를 세 칸으로 */
@media (width >= 1000px) {
  .fov {
    grid-template-columns: minmax(14rem, 1fr) minmax(0, 1.6fr) minmax(16rem, 1.2fr);
    align-items: start;
    gap: var(--gutter);
  }
}
</style>
