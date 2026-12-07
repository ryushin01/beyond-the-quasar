import { useEventListener, useResizeObserver } from '@vueuse/core'
import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

import { createFullscreenShader } from '../lib/fullscreen-shader'
import { useVisibleFrameLoop } from './frame-loop'
import { useMotionPreference } from './preference'

// 시간이 너무 커지면 셰이더의 소수 계산이 거칠어지므로 한 시간마다 0으로 되돌립니다.
const TIME_WRAP_SECONDS = 3600
// 평균 프레임 시간이 이보다 길면(약 30fps 미만) 해상도를 낮춥니다.
const SLOW_FRAME_MS = 34
// 평균을 내는 프레임 수
const SAMPLE_FRAMES = 40
// 해상도 배율의 하한
const MIN_QUALITY = 0.45

// 이름 → GPU 안의 유니폼 위치 표
type Uniforms<Name extends string> = Record<Name, WebGLUniformLocation | null>

// useShaderStage에 넘기는 옵션
export interface ShaderStageOptions<Name extends string> {
  // 버텍스·프래그먼트 셰이더 소스
  vertex: string
  fragment: string
  // 셰이더에 넘길 값(유니폼)의 이름들. 'uResolution'과 'uTime'은 이 컴포저블이 직접 채우므로 꼭 들어 있어야 합니다.
  uniforms: readonly (Name | 'uResolution' | 'uTime')[]
  // 장면마다 다른 값을 셰이더에 넘기는 함수(해상도와 시간은 빼고). now는 밀리초 시각입니다.
  write: (gl: WebGLRenderingContext, uniforms: Uniforms<Name>, now: number) => void
  // 모션이 꺼져 있을 때 고정해 둘 장면 시간(초). 보기 좋은 정지 화면이 나오는 값을 고릅니다.
  stillTime: number
  // GPU 가속이 없는 환경(소프트웨어 렌더러)도 허용할지. 테스트에서만 켭니다.
  allowSoftware?: () => boolean
  // 문맥을 얻은 뒤에도 장치 이름을 확인해 소프트웨어 렌더러면 포기할지
  rejectSoftwareRenderer?: boolean
  // 평균 프레임 시간이 이보다 길면 평균을 다 모으지 않고 바로 가장 낮은 해상도로 내립니다. 주지 않으면 쓰지 않습니다.
  stallFrameMs?: number
}

// 소프트웨어 렌더러(SwiftShader·llvmpipe 등)인지 봅니다.
// GPU가 없는 CI·가상 머신에서는 셰이더 계산이 CPU에서 돌아 화면이 멈추기 때문입니다.
function isSoftwareRenderer(context: WebGLRenderingContext): boolean {
  // 이 확장이 있으면 실제 그래픽 장치 이름을 알 수 있습니다.
  const info = context.getExtension('WEBGL_debug_renderer_info')
  const renderer = String(context.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER) ?? '')
  return /swiftshader|llvmpipe|software|softpipe/i.test(renderer)
}

// 화면 전체를 덮는 WebGL 셰이더 배경을 관리하는 컴포저블입니다(지구·이벤트 화면이 함께 씀).
// 맡는 일: 문맥·셰이더 준비, 크기 맞추기, 보일 때만 그리기, 느린 기기에서 해상도 낮추기,
//         WebGL 문맥을 잃었다 되찾기, 첫 화면 글자를 늦추지 않게 한가할 때 시작하기, 떠날 때 정리.
export function useShaderStage<Name extends string>(
  canvas: Readonly<Ref<HTMLCanvasElement | null | undefined>>,
  options: ShaderStageOptions<Name>,
) {
  const { enabled } = useMotionPreference()
  // WebGL을 쓸 수 없는지(그러면 부른 쪽이 CSS 그림으로 대신함)
  const unsupported = ref(false)
  // 셰이더가 준비되어 그릴 수 있는지. WebGL 문맥을 잃으면 false가 됩니다.
  const ready = ref(false)

  // 아래는 그리기에만 쓰는 값이라 반응형으로 만들지 않습니다.
  let gl: WebGLRenderingContext | null = null
  let uniforms: Uniforms<Name | 'uResolution' | 'uTime'> | null = null
  // 한 장만 그리려고 예약한 프레임 번호
  let pendingDraw = 0
  let startedAt = 0
  // 지금 해상도 배율(1 = 원래 크기)
  let quality = 1
  // 프레임 시간을 재기 위한 값들
  let lastFrameAt = 0
  let frameSum = 0
  let frameCount = 0
  let disposed = false
  // 한가할 때 실행하려고 예약한 번호
  let idle = 0

  // WebGL 문맥을 얻고 셰이더를 준비합니다. 실패하면 false
  function setup(): boolean {
    const allowSoftware = options.allowSoftware?.() ?? false
    gl =
      canvas.value?.getContext('webgl', {
        antialias: false,
        powerPreference: 'high-performance',
        // 성능이 크게 떨어지는 환경(GPU 가속 없음)이면 아예 문맥을 주지 말라고 요청합니다.
        failIfMajorPerformanceCaveat: !allowSoftware,
      }) ?? null
    if (!gl) return false
    if (options.rejectSoftwareRenderer && !allowSoftware && isSoftwareRenderer(gl)) {
      // 문맥은 얻었지만 소프트웨어 렌더러면 돌려주고 포기합니다.
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      gl = null
      return false
    }
    uniforms = createFullscreenShader(gl, options.vertex, options.fragment, options.uniforms)
    return uniforms !== null
  }

  // 캔버스의 실제 픽셀 수를 맞춥니다.
  // 픽셀마다 무거운 계산을 하므로 고해상도 화면에서도 1배까지만 쓰고, 품질 배율을 곱합니다(CSS가 화면 크기로 늘려 줌).
  function resize(): void {
    if (!canvas.value || !gl) return
    const scale = Math.min(window.devicePixelRatio || 1, 1) * quality
    const width = Math.max(1, Math.round(canvas.value.clientWidth * scale))
    const height = Math.max(1, Math.round(canvas.value.clientHeight * scale))
    if (canvas.value.width === width && canvas.value.height === height) return
    canvas.value.width = width
    canvas.value.height = height
    gl.viewport(0, 0, width, height)
    draw(performance.now())
  }

  // 한 프레임을 그립니다.
  function draw(now: number): void {
    if (!gl || !uniforms || !ready.value) return
    gl.uniform2f(uniforms.uResolution, gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.uniform1f(uniforms.uTime, enabled.value ? ((now - startedAt) / 1000) % TIME_WRAP_SECONDS : options.stillTime)
    options.write(gl, uniforms, now)
    // 꼭짓점 3개(화면을 덮는 삼각형 하나)를 그립니다.
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  // [성능] 프레임 시간을 재서, 느린 기기에서는 내부 해상도만 낮춰 움직임을 유지합니다(적응형 품질).
  function adaptQuality(now: number): void {
    if (lastFrameAt) {
      frameSum += now - lastFrameAt
      frameCount += 1
    }
    lastFrameAt = now
    // 심하게 버벅이면 평균을 다 모으지 않고 바로 가장 낮은 해상도로 내립니다.
    if (options.stallFrameMs && frameCount > 0 && frameSum / frameCount > options.stallFrameMs && quality > MIN_QUALITY) {
      quality = MIN_QUALITY
      frameSum = 0
      frameCount = 0
      resize()
      return
    }
    // 40프레임이 모일 때까지 기다립니다.
    if (frameCount < SAMPLE_FRAMES) return
    const average = frameSum / frameCount
    frameSum = 0
    frameCount = 0
    // 평균이 느리면 해상도를 20% 낮춥니다(하한까지).
    if (average > SLOW_FRAME_MS && quality > MIN_QUALITY) {
      quality = Math.max(MIN_QUALITY, quality * 0.8)
      resize()
    }
  }

  // 화면에 보이고, 탭이 열려 있고, 모션이 허용되고, 준비가 끝났을 때만 매 프레임 그립니다. 아니면 정지 화면 한 장만 그립니다.
  const loop = useVisibleFrameLoop(canvas, {
    onFrame: (now) => {
      draw(now)
      adaptQuality(now)
    },
    onStill: draw,
    // 다시 시작할 때 프레임 시간 재기를 비웁니다(멈춰 있던 시간이 "느린 프레임"으로 잡히지 않게).
    onPlay: () => (lastFrameAt = 0),
    active: () => enabled.value && ready.value,
  })

  // 루프가 돌지 않을 때(모션 꺼짐 등) 장면 값이 바뀌면 한 장만 다시 그립니다.
  function drawOnce(): void {
    if (loop.isRunning() || pendingDraw) return
    pendingDraw = requestAnimationFrame((now) => {
      pendingDraw = 0
      draw(now)
    })
  }

  useResizeObserver(canvas, resize)

  // 휴대폰에서 탭을 오래 숨기거나 GPU가 초기화되면 WebGL 문맥을 잃습니다.
  // 기본 동작을 막아야(preventDefault) 브라우저가 나중에 문맥을 되돌려 줍니다.
  useEventListener(canvas, 'webglcontextlost', (event: Event) => {
    if (disposed) return
    event.preventDefault()
    ready.value = false
  })
  // 되찾으면 셰이더를 다시 준비해 이어 그립니다(그러지 않으면 검은 화면으로 남음).
  useEventListener(canvas, 'webglcontextrestored', () => {
    if (disposed) return
    if (!setup()) {
      unsupported.value = true
      return
    }
    ready.value = true
    // 모션이 꺼져 있으면 돌릴 조건이 그대로라 루프가 스스로 다시 정해지지 않습니다. 직접 불러 정지 화면이라도 한 장 그립니다.
    loop.play()
  })

  // 셰이더를 준비하고 그리기 시작합니다.
  function start(): void {
    if (disposed) return
    startedAt = performance.now()
    if (!setup()) {
      unsupported.value = true
      return
    }
    ready.value = true
    resize()
  }

  // [성능] 셰이더 컴파일은 수십 ms가 걸립니다. 첫 화면의 글자를 늦추지 않도록, 글자가 그려진 뒤 브라우저가 한가할 때 시작합니다.
  // requestIdleCallback이 없는 브라우저(Safari)에서는 60ms 뒤에 시작합니다.
  onMounted(() => {
    idle = typeof requestIdleCallback === 'function' ? requestIdleCallback(start, { timeout: 600 }) : window.setTimeout(start, 60)
  })

  onBeforeUnmount(() => {
    disposed = true
    ready.value = false
    if (typeof cancelIdleCallback === 'function') cancelIdleCallback(idle)
    clearTimeout(idle)
    cancelAnimationFrame(pendingDraw)
    // WebGL 문맥은 브라우저당 개수 제한이 있어, 화면을 오갈 때마다 쌓이지 않게 바로 돌려줍니다.
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    gl = null
    uniforms = null
  })

  return { unsupported, ready, drawOnce }
}
