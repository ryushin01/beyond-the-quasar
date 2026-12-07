// 커밋 은하수의 3D 장면입니다(three.js). 저장소 하나가 행성계 하나이고, 커밋이 그 안의 빛나는 점입니다.
// 이 파일은 three.js를 가져오므로 크기가 큽니다. 컴포넌트가 화면을 열 때에만 import()로 늦게 불러옵니다.
// 화면(Vue)은 이 파일이 돌려주는 GalaxyScene의 함수만 부르고, three.js의 물체는 이 파일 밖으로 내보내지 않습니다.
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
} from 'three'
// 마우스·터치로 카메라를 돌리고 확대하는 조종 장치
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

import { SYSTEM_RADIUS, type CommitGroup, type Vec3 } from '@/entities/commit'

// 행성계 하나를 그리는 데 필요한 값(자리 계산은 entities/commit이 이미 끝낸 것)
export interface GalaxyBody {
  // 은하에서의 자리
  center: Vec3
  // 커밋마다의 자리(행성계 가운데 기준)와 색 묶음, 병합 커밋인지
  positions: Vec3[]
  groups: CommitGroup[]
  merges: boolean[]
  // 본선을 잇는 선과, 가지마다의 선
  mainline: Vec3[]
  arcs: Vec3[][]
}

// 테마에서 읽어 온 색(CSS 색 글자)
export interface GalaxyColors {
  ink: string
  muted: string
  signal: string
  alert: string
}

// 화면이 장면에 시킬 수 있는 일
export interface GalaxyScene {
  // 그릴 행성계들을 바꿉니다.
  setBodies(bodies: GalaxyBody[]): void
  setColors(colors: GalaxyColors): void
  // 행성계 하나로 다가가거나(index), 은하 전체로 물러납니다(null). animate가 거짓이면 움직임 없이 바로 옮깁니다.
  focus(index: number | null, animate: boolean): void
  // 화면의 한 점(브라우저 좌표)에서 가장 가까운 행성계의 번호. 가까운 것이 없으면 null
  pick(clientX: number, clientY: number): number | null
  rotate(radians: number): void
  zoom(factor: number): void
  setAutoRotate(on: boolean): void
  resize(width: number, height: number): void
  dispose(): void
}

// 카메라: 시야각(도)과 은하 전체를 볼 때의 자리
const FOV_DEG = 45
const OVERVIEW = new Vector3(0, 67, 87)
// 은하 전체가 가로로 다 들어오는 화면비(가로 ÷ 세로). 이보다 좁은 화면(휴대폰)에서는 그만큼 물러납니다.
const OVERVIEW_ASPECT = 1.15
// 행성계로 다가갔을 때의 거리(옆으로)와 높이
const FOCUS_DISTANCE = 7.5
const FOCUS_HEIGHT = 3.4
// 다가가는 움직임: 프레임마다 남은 거리의 이 비율만큼 갑니다(점점 느려지며 멈춤).
const FLY_EASE = 0.085
const FLY_DONE = 0.02
// 누른 곳에서 이 거리(px) 안에 있는 행성계만 고릅니다.
const PICK_RADIUS = 36

// 점의 크기(장면 단위). 화면에서는 거리에 따라 작아집니다.
const SIZE = { commit: 0.1, merge: 0.15, starBase: 0.55, starPerLog: 0.12, dustMin: 0.05, dustRange: 0.12 } as const
// 아무리 멀어도 점이 이 크기(px)보다 작아지지 않게 해, 은하 전체를 볼 때도 커밋들이 빛무리로 보입니다.
const MIN_POINT_PX = 1.6
// 은하의 팔에 뿌리는 먼지 별의 수
const DUST_COUNT = 1400

// 점 하나를 그리는 셰이더입니다. three.js가 position·modelViewMatrix·projectionMatrix를 넣어 줍니다.
// - 꼭짓점 셰이더: 점의 화면 위치를 구하고, 크기를 "장면 단위 크기 × 배율 ÷ 카메라까지의 거리"로 정합니다(멀수록 작게).
// - 조각 셰이더: 네모난 점을 가운데가 밝고 가장자리가 흐린 둥근 빛으로 바꿉니다. 마지막 줄은 three.js의 색 공간 변환입니다.
// [주의] 셰이더 문자열 안에는 설명을 쓰지 않습니다(문자열은 번들에 그대로 실림).
const VERTEX = `
attribute vec3 aColor;
attribute float aSize;
uniform float uScale;
uniform float uMin;
varying vec3 vColor;
void main() {
  vColor = aColor;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = max(aSize * uScale / -mvPosition.z, uMin);
  gl_Position = projectionMatrix * mvPosition;
}
`
const FRAGMENT = `
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float alpha = smoothstep(0.5, 0.08, d);
  gl_FragColor = vec4(vColor, alpha);
  #include <colorspace_fragment>
}
`

// 0~1 사이의 "정해진 순서의" 난수를 내는 함수를 만듭니다(선형 합동 생성기). 같은 씨앗이면 늘 같은 먼지 별이 나옵니다.
function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0
    return state / 4_294_967_296
  }
}

// 은하의 팔을 따라 흩어진 먼지 별의 자리와 크기
function dust(): { positions: number[]; sizes: number[] } {
  const next = seeded(20_261_207)
  const positions: number[] = []
  const sizes: number[] = []
  for (let index = 0; index < DUST_COUNT; index++) {
    // 가운데에 더 많이 몰리게(제곱), 팔 두 개 가운데 하나를 골라 그 둘레에 흩뿌립니다.
    const t = next() ** 1.4
    const radius = 3 + t * 50
    const angle = (index % 2) * Math.PI + t * Math.PI * 1.6 + (next() - 0.5) * 1.1
    positions.push(
      Math.cos(angle) * radius + (next() - 0.5) * 4,
      (next() - 0.5) * 3.2 * (1 - t * 0.6),
      Math.sin(angle) * radius + (next() - 0.5) * 4,
    )
    sizes.push(SIZE.dustMin + next() * SIZE.dustRange)
  }
  return { positions, sizes }
}

// 선의 점들을 "두 점씩 한 토막"으로 풀어 씁니다(LineSegments가 받는 모양). 가운데 좌표를 더해 은하 좌표로 옮깁니다.
function segments(path: readonly Vec3[], center: Vec3, out: number[]): void {
  for (let index = 0; index + 1 < path.length; index++) {
    const a = path[index]!
    const b = path[index + 1]!
    out.push(a[0] + center[0], a[1] + center[1], a[2] + center[2], b[0] + center[0], b[1] + center[1], b[2] + center[2])
  }
}

// 장면을 만듭니다. WebGL을 쓸 수 없으면 여기서 예외가 나고, 부르는 쪽(컴포넌트)이 대신 안내를 보여 줍니다.
export function createGalaxyScene(canvas: HTMLCanvasElement, colors: GalaxyColors): GalaxyScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  try {
    return buildScene(renderer, canvas, colors)
  } catch (error) {
    // 만들다 실패하면 잡아 둔 WebGL 문맥을 바로 돌려줍니다(브라우저의 문맥 수 한도에 걸리지 않게).
    renderer.dispose()
    renderer.forceContextLoss()
    throw error
  }
}

function buildScene(renderer: WebGLRenderer, canvas: HTMLCanvasElement, initialColors: GalaxyColors): GalaxyScene {
  // 고해상도 화면에서도 2배까지만 그려 부담을 줄입니다.
  const pixelRatio = Math.min(window.devicePixelRatio, 2)
  renderer.setPixelRatio(pixelRatio)
  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV_DEG, 1, 0.1, 400)
  camera.position.copy(OVERVIEW)
  // 지금 화면비에서 은하 전체를 보는 자리
  const overview = (): Vector3 => OVERVIEW.clone().multiplyScalar(Math.max(1, OVERVIEW_ASPECT / camera.aspect))

  const controls = new OrbitControls(camera, canvas)
  // 손을 떼도 부드럽게 멈추는 관성
  controls.enableDamping = true
  // 옆으로 밀기(pan)는 막고 돌리기·확대만 둡니다.
  controls.enablePan = false
  controls.minDistance = 3
  // 세로로 긴 화면에서 은하 전체를 보려고 물러나는 거리까지 허용합니다.
  controls.maxDistance = 260
  controls.autoRotateSpeed = 0.25

  // 점 재질: 모든 점(커밋·별·먼지)이 같은 셰이더를 씁니다.
  // AdditiveBlending: 겹친 점의 빛을 더해 밝게 / depthWrite: false → 투명한 점끼리 서로 가리지 않게
  // uniform: 셰이더에 넘기는 값. uScale은 화면 크기가 바뀔 때 resize()가 고칩니다.
  const uniforms = { uScale: { value: 1 }, uMin: { value: MIN_POINT_PX * pixelRatio } }
  const pointMaterial = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  // 선 재질: 본선은 흐리게, 가지는 강조색으로, 고른 행성계의 테두리는 또렷하게
  const mainMaterial = new LineBasicMaterial({ transparent: true, opacity: 0.28 })
  const arcMaterial = new LineBasicMaterial({ transparent: true, opacity: 0.55 })
  const ringMaterial = new LineBasicMaterial({ transparent: true, opacity: 0.85 })

  // 물체들: 커밋 점, 별(행성계의 가운데), 먼지 별, 본선 선, 가지 선
  const commitPoints = new Points(new BufferGeometry(), pointMaterial)
  const starPoints = new Points(new BufferGeometry(), pointMaterial)
  const dustData = dust()
  const dustPoints = new Points(
    new BufferGeometry().setAttribute('position', new Float32BufferAttribute(dustData.positions, 3)),
    pointMaterial,
  )
  dustPoints.geometry.setAttribute('aSize', new Float32BufferAttribute(dustData.sizes, 1))
  const mainLines = new LineSegments(new BufferGeometry(), mainMaterial)
  const arcLines = new LineSegments(new BufferGeometry(), arcMaterial)
  // 점·선은 카메라 밖 판정(구 계산)을 건너뜁니다. 자료를 바꿀 때마다 다시 계산하지 않아도 사라지지 않습니다.
  for (const object of [commitPoints, starPoints, dustPoints, mainLines, arcLines]) object.frustumCulled = false

  // 고른 행성계를 두르는 원(가로로 누운 고리)
  const ringPoints: number[] = []
  const RING_SEGMENTS = 72
  for (let index = 0; index < RING_SEGMENTS; index++) {
    const angle = (index / RING_SEGMENTS) * Math.PI * 2
    ringPoints.push(Math.cos(angle) * SYSTEM_RADIUS * 1.18, 0, Math.sin(angle) * SYSTEM_RADIUS * 1.18)
  }
  const ring = new LineLoop(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(ringPoints, 3)), ringMaterial)
  ring.visible = false

  scene.add(dustPoints, mainLines, arcLines, commitPoints, starPoints, ring)

  let bodies: GalaxyBody[] = []
  let colors = initialColors
  let width = 1
  let height = 1
  let running = true
  // 예약해 둔 다음 프레임의 번호(0이면 예약 없음)
  let pending = 0
  // 카메라가 날아가는 목적지. null이면 날아가는 중이 아닙니다.
  let flight: { target: Vector3; position: Vector3 } | null = null
  // 행성계로 다가가 있는지, 사용자가 직접 돌리거나 확대한 적이 있는지(그 뒤로는 화면 크기가 바뀌어도 카메라를 옮기지 않음)
  let focused = false
  let touched = false

  // 색 글자를 three.js의 색(0~1의 r·g·b)으로
  const rgb = (css: string): number[] => {
    const color = new Color(css)
    return [color.r, color.g, color.b]
  }

  // 색 속성을 다시 채웁니다(테마가 바뀌거나 자료가 바뀔 때).
  function paint(): void {
    const palette: Record<CommitGroup, number[]> = {
      feat: rgb(colors.signal),
      fix: rgb(colors.alert),
      merge: rgb(colors.ink),
      // 그 밖의 커밋은 흐린 색을 조금 더 어둡게 해 병합(글자색)과 구분되게 합니다.
      other: rgb(colors.muted).map((value) => value * 0.7),
    }
    const commitColors: number[] = []
    for (const body of bodies) for (const group of body.groups) commitColors.push(...palette[group])
    commitPoints.geometry.setAttribute('aColor', new Float32BufferAttribute(commitColors, 3))
    const ink = rgb(colors.ink)
    starPoints.geometry.setAttribute(
      'aColor',
      new Float32BufferAttribute(
        bodies.flatMap(() => ink),
        3,
      ),
    )
    // 먼지 별은 흐린 색을 더 어둡게
    const dim = rgb(colors.muted).map((value) => value * 0.55)
    dustPoints.geometry.setAttribute('aColor', new Float32BufferAttribute(Array.from({ length: DUST_COUNT }, () => dim).flat(), 3))
    mainMaterial.color.set(colors.muted)
    arcMaterial.color.set(colors.signal)
    ringMaterial.color.set(colors.ink)
  }

  // 한 프레임을 그립니다. 움직이는 동안에만 다음 프레임을 예약합니다(가만히 있으면 그리지 않음).
  function render(): void {
    pending = 0
    if (!running) return
    if (flight) {
      controls.target.lerp(flight.target, FLY_EASE)
      camera.position.lerp(flight.position, FLY_EASE)
      // 목적지에 거의 닿았으면 딱 맞추고 끝냅니다.
      if (camera.position.distanceTo(flight.position) < FLY_DONE) {
        controls.target.copy(flight.target)
        camera.position.copy(flight.position)
        flight = null
      }
    }
    const moving = controls.update()
    renderer.render(scene, camera)
    if (moving || controls.autoRotate || flight) requestRender()
  }
  function requestRender(): void {
    if (!pending && running) pending = requestAnimationFrame(render)
  }
  // 사용자가 직접 돌리기 시작하면 날아가던 것을 멈춥니다(손과 싸우지 않게).
  const cancelFlight = (): void => {
    flight = null
    touched = true
  }
  controls.addEventListener('change', requestRender)
  controls.addEventListener('start', cancelFlight)
  // WebGL 문맥을 잃었다 되찾으면 다시 그립니다(three.js가 자원을 되살림).
  canvas.addEventListener('webglcontextrestored', requestRender)
  paint()
  requestRender()

  return {
    setBodies(next) {
      bodies = next
      const positions: number[] = []
      const sizes: number[] = []
      const mains: number[] = []
      const arcs: number[] = []
      const stars: number[] = []
      const starSizes: number[] = []
      for (const body of bodies) {
        body.positions.forEach((position, index) => {
          positions.push(position[0] + body.center[0], position[1] + body.center[1], position[2] + body.center[2])
          sizes.push(body.merges[index] ? SIZE.merge : SIZE.commit)
        })
        segments(body.mainline, body.center, mains)
        for (const arc of body.arcs) segments(arc, body.center, arcs)
        stars.push(...body.center)
        // 커밋이 많은 저장소일수록 별이 큽니다(로그로 눌러 차이가 지나치지 않게).
        starSizes.push(SIZE.starBase + Math.log10(body.positions.length + 1) * SIZE.starPerLog)
      }
      commitPoints.geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
      commitPoints.geometry.setAttribute('aSize', new Float32BufferAttribute(sizes, 1))
      starPoints.geometry.setAttribute('position', new Float32BufferAttribute(stars, 3))
      starPoints.geometry.setAttribute('aSize', new Float32BufferAttribute(starSizes, 1))
      mainLines.geometry.setAttribute('position', new Float32BufferAttribute(mains, 3))
      arcLines.geometry.setAttribute('position', new Float32BufferAttribute(arcs, 3))
      paint()
      requestRender()
    },
    setColors(next) {
      colors = next
      paint()
      requestRender()
    },
    focus(index, animate) {
      const body = index === null ? undefined : bodies[index]
      focused = Boolean(body)
      let goal: { target: Vector3; position: Vector3 }
      if (body) {
        const center = new Vector3(...body.center)
        // 지금 카메라가 있는 쪽에서 다가갑니다(화면이 휙 돌지 않게). 바로 위에 있으면 정면에서.
        const side = camera.position.clone().sub(center).setY(0)
        if (side.lengthSq() < 0.0001) side.set(0, 0, 1)
        goal = {
          target: center,
          position: center
            .clone()
            .add(side.setLength(FOCUS_DISTANCE))
            .setY(center.y + FOCUS_HEIGHT),
        }
        ring.position.copy(center)
        ring.visible = true
      } else {
        goal = { target: new Vector3(0, 0, 0), position: overview() }
        ring.visible = false
        // 전체 보기로 돌아오면 다시 화면 크기에 맞춰 줍니다.
        touched = false
      }
      if (animate) flight = goal
      else {
        flight = null
        controls.target.copy(goal.target)
        camera.position.copy(goal.position)
      }
      requestRender()
    },
    pick(clientX, clientY) {
      const rect = canvas.getBoundingClientRect()
      // 카메라의 행렬은 보통 그릴 때 갱신됩니다. 옮긴 직후(아직 그리기 전)에 눌러도 지금 자리로 계산하도록 여기서 갱신합니다.
      camera.updateMatrixWorld()
      let best: number | null = null
      let bestDistance = PICK_RADIUS
      bodies.forEach((body, index) => {
        // 은하 좌표를 화면 좌표로: project()는 -1~1의 값을 주므로 캔버스 크기로 바꿉니다.
        const projected = new Vector3(...body.center).project(camera)
        // z가 1보다 크면 카메라 뒤쪽
        if (projected.z > 1) return
        const x = rect.left + ((projected.x + 1) / 2) * rect.width
        const y = rect.top + ((1 - projected.y) / 2) * rect.height
        const distance = Math.hypot(x - clientX, y - clientY)
        if (distance < bestDistance) {
          best = index
          bestDistance = distance
        }
      })
      return best
    },
    rotate(radians) {
      cancelFlight()
      // 카메라를 바라보는 점 둘레로(세로축 기준) 돌립니다.
      const offset = camera.position.clone().sub(controls.target)
      offset.applyAxisAngle(new Vector3(0, 1, 0), radians)
      camera.position.copy(controls.target).add(offset)
      requestRender()
    },
    zoom(factor) {
      cancelFlight()
      const offset = camera.position.clone().sub(controls.target)
      const distance = Math.min(controls.maxDistance, Math.max(controls.minDistance, offset.length() * factor))
      camera.position.copy(controls.target).add(offset.setLength(distance))
      requestRender()
    },
    setAutoRotate(on) {
      controls.autoRotate = on
      // 모션을 끄면 관성도 끕니다(손을 뗀 뒤 계속 움직이지 않게).
      controls.enableDamping = on
      requestRender()
    },
    resize(nextWidth, nextHeight) {
      width = Math.max(1, nextWidth)
      height = Math.max(1, nextHeight)
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      // 은하 전체를 보는 중이고 아직 손대지 않았다면, 바뀐 화면비에 맞는 자리로 옮깁니다.
      if (!focused && !touched && !flight) camera.position.copy(overview())
      // 점 크기 배율: 화면 높이(실제 화소)와 시야각으로 "장면 단위 1이 거리 1에서 몇 px인지"를 구합니다.
      uniforms.uScale.value = (height * pixelRatio) / (2 * Math.tan((FOV_DEG * Math.PI) / 360))
      requestRender()
    },
    dispose() {
      running = false
      cancelAnimationFrame(pending)
      controls.removeEventListener('change', requestRender)
      controls.removeEventListener('start', cancelFlight)
      canvas.removeEventListener('webglcontextrestored', requestRender)
      controls.dispose()
      for (const object of [commitPoints, starPoints, dustPoints, mainLines, arcLines, ring]) object.geometry.dispose()
      for (const material of [pointMaterial, mainMaterial, arcMaterial, ringMaterial]) material.dispose()
      renderer.dispose()
      // dispose만으로는 브라우저가 문맥을 한동안 쥐고 있어, 바로 돌려줍니다.
      renderer.forceContextLoss()
    },
  }
}
