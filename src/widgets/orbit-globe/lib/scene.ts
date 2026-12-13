// three.js: WebGL로 3D 장면을 그리는 라이브러리입니다. 필요한 것만 이름으로 가져와 번들에 쓰는 부분만 담깁니다.
import {
  // 빛(glTF 모델이 있을 때만 씀): 고른 바탕빛 / 한 방향 빛
  AmbientLight,
  DirectionalLight,
  // 꼭짓점 좌표를 담는 도형 데이터
  BufferGeometry,
  Float32BufferAttribute,
  // 여러 물체를 묶는 그룹
  Group,
  // 이어진 선 / 선 재질 / 끊어진 선분들
  Line,
  LineBasicMaterial,
  LineSegments,
  // 면이 있는 물체 / 빛 계산 없는 단색 재질
  Mesh,
  MeshBasicMaterial,
  // 팔면체(마름모 모양) / 구
  OctahedronGeometry,
  // 원근 카메라 / 장면
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  // 3차원 벡터 / 렌더러
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three'
// OrbitControls: 마우스·터치로 카메라를 돌리고 확대하는 조작
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

import type { ScenePoint } from '@/entities/satellite'

import { disposeModel, loadModel } from './models'

// 지구본에 그릴 궤도 하나
export interface GlobeOrbit {
  // 위성 번호(표시를 찾는 이름표)
  id: number
  // 궤도 고리를 이루는 점들
  path: ScenePoint[]
  military: boolean
}

// 장면에 쓰는 색(화면 테마의 CSS 변수에서 읽어 옴)
export interface GlobeColors {
  line: string
  lineStrong: string
  paper: string
  signal: string
  alert: string
}

// 컴포넌트가 장면을 조작하는 손잡이. three.js를 직접 다루지 않아도 되게 감쌉니다.
export interface GlobeScene {
  // 궤도선과 위성 표시를 새로 만듭니다. 보여 줄 위성이 바뀔 때만 부릅니다.
  setOrbits(orbits: GlobeOrbit[]): void
  // 이미 만든 표시의 위치만 옮깁니다. 위치를 모르면(null) 숨깁니다.
  setPositions(positions: Map<number, ScenePoint | null>): void
  setColors(colors: GlobeColors): void
  // 지구를 자전 각도만큼 돌립니다.
  setEarthRotation(radians: number): void
  // 카메라를 좌우로 돌립니다(단추용).
  rotate(radians: number): void
  // 카메라 거리를 factor배로(단추용).
  zoom(factor: number): void
  // 자동 회전을 켜고 끕니다. 끄면 바뀐 것이 있을 때만 한 장씩 그립니다. 화면 밖에서는 끕니다.
  setAutoRotate(on: boolean): void
  resize(width: number, height: number): void
  // 장면을 치우고 GPU 자원을 돌려줍니다.
  dispose(): void
}

// 경위선 간격(도)과, 원 하나를 나누는 선분 수
const GRATICULE_STEP = 30
const SEGMENTS = 96

// 위도선·경도선을 선분 묶음으로 만듭니다. 지구가 도는 것을 눈으로 읽을 수 있게 하는 눈금입니다.
function graticule(): BufferGeometry {
  // x, y, z가 차례로 이어지는 숫자 배열(선분 하나에 점 둘)
  const points: number[] = []
  // 위도·경도 → 반지름 1인 구 위의 좌표(y가 북극 방향)
  const at = (lat: number, lon: number) => {
    const phi = (lat * Math.PI) / 180
    const lambda = (lon * Math.PI) / 180
    return [Math.cos(phi) * Math.cos(lambda), Math.sin(phi), -Math.cos(phi) * Math.sin(lambda)]
  }
  // 위도선: −60°부터 60°까지 30° 간격의 가로 원
  for (let lat = -60; lat <= 60; lat += GRATICULE_STEP) {
    for (let i = 0; i < SEGMENTS; i++) points.push(...at(lat, (i / SEGMENTS) * 360), ...at(lat, ((i + 1) / SEGMENTS) * 360))
  }
  // 경도선: 30° 간격으로 남극에서 북극까지 잇는 반원
  for (let lon = 0; lon < 360; lon += GRATICULE_STEP) {
    for (let i = 0; i < SEGMENTS / 2; i++)
      points.push(...at(-90 + (i / (SEGMENTS / 2)) * 180, lon), ...at(-90 + ((i + 1) / (SEGMENTS / 2)) * 180, lon))
  }
  // 숫자 3개씩이 꼭짓점 하나
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3))
}

// three.js 장면을 만듭니다.
// 컴포넌트가 이 파일을 "늦게" 불러오므로(dynamic import), three.js는 3D 보기를 열 때만 내려받습니다.
// WebGL을 쓸 수 없으면 예외를 던지고, 부른 쪽이 글 안내로 대신합니다.
export function createGlobeScene(canvas: HTMLCanvasElement, colors: GlobeColors): GlobeScene {
  // antialias: 선의 계단 현상을 줄임, alpha: 바탕을 투명하게(페이지 바탕색이 비침)
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  try {
    return buildScene(renderer, canvas, colors)
  } catch (error) {
    // 렌더러는 만들었는데 나머지 준비가 실패한 경우, 바로 정리합니다.
    // dispose()만으로는 브라우저가 WebGL 문맥을 가비지 컬렉션 때까지 쥐고 있어(브라우저당 개수 제한이 있음),
    // 보기를 여닫을 때마다 쌓이지 않게 forceContextLoss()로 즉시 돌려줍니다.
    renderer.dispose()
    renderer.forceContextLoss()
    throw error
  }
}

function buildScene(renderer: WebGLRenderer, canvas: HTMLCanvasElement, colors: GlobeColors): GlobeScene {
  // 고해상도 화면 대응(최대 2배)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

  const scene = new Scene()
  // 시야각 40°, 가로세로비 1(뒤에 resize로 맞춤), 가까운·먼 한계 0.1~200
  const camera = new PerspectiveCamera(40, 1, 0.1, 200)
  // 지구(반지름 1)에서 떨어져 살짝 위에서 내려다봅니다. 정지궤도(약 6.6)까지 보이는 거리입니다.
  camera.position.set(0, 4, 18)

  const controls = new OrbitControls(camera, canvas)
  // 감속: 끌다 놓아도 조금 더 미끄러지듯 돕니다.
  controls.enableDamping = true
  // 화면 이동(pan)은 끄고 회전·확대만
  controls.enablePan = false
  controls.minDistance = 2.5
  controls.maxDistance = 40
  controls.autoRotateSpeed = 0.6

  // 지구: 바탕색으로 칠한 구가 뒤쪽 궤도를 가리고(occluder), 그 위에 경위선을 그립니다.
  const earth = new Group()
  const occluderMaterial = new MeshBasicMaterial({ color: colors.paper })
  // 경위선(반지름 1)보다 살짝 작게 만들어 선이 구에 파묻히지 않게 합니다.
  const occluder = new Mesh(new SphereGeometry(0.995, 64, 32), occluderMaterial)
  const gridMaterial = new LineBasicMaterial({ color: colors.line, transparent: true, opacity: 0.9 })
  const grid = new LineSegments(graticule(), gridMaterial)
  earth.add(occluder, grid)
  scene.add(earth)

  // 궤도선과 위성 표시를 담는 그룹
  const orbitGroup = new Group()
  scene.add(orbitGroup)
  // [성능] 재질과 도형은 한 번만 만들어 모든 궤도·표시가 함께 씁니다.
  const orbitMaterial = new LineBasicMaterial({ color: colors.signal, transparent: true, opacity: 0.55 })
  const militaryOrbitMaterial = new LineBasicMaterial({ color: colors.alert, transparent: true, opacity: 0.7 })
  // 색만으로 구분하지 않도록 군사 위성은 마름모(팔면체), 나머지는 구로 표시합니다(KWCAG 5.4.1).
  const markerGeometry = new SphereGeometry(0.06, 12, 8)
  const militaryGeometry = new OctahedronGeometry(0.1)
  const markerMaterial = new MeshBasicMaterial({ color: colors.signal })
  const militaryMarkerMaterial = new MeshBasicMaterial({ color: colors.alert })

  let width = 1
  let height = 1
  // dispose 뒤에는 더 그리지 않게 하는 깃발
  let running = true
  // 예약한 프레임 번호(0이면 예약 없음)
  let pending = 0
  // 위성 번호 → 표시(기본은 Mesh, 위성 모델이 있으면 그 복제본)
  const markers = new Map<number, Object3D>()
  // 마지막으로 받은 궤도·위치. 위성 모델이 늦게 도착하면 이것으로 표시를 다시 만듭니다.
  let lastOrbits: GlobeOrbit[] = []
  let lastPositions = new Map<number, ScenePoint | null>()
  // 읽어 온 glTF 모델(없으면 기본 표현). 위성 모델은 표시마다 복제해 도형·재질을 함께 씁니다.
  const models: { earth?: Object3D; satellite?: Object3D; military?: Object3D } = {}
  let lit = false

  // 궤도선과 표시를 모두 치웁니다.
  function clearOrbits(): void {
    // 지우면서 돌면 목록이 줄어들므로, 맨 앞 것을 빼는 일을 빌 때까지 되풀이합니다.
    while (orbitGroup.children.length > 0) {
      const child = orbitGroup.children[0]!
      orbitGroup.remove(child)
      // 궤도선의 도형은 궤도마다 따로 만든 것이라 GPU에서 지워 줍니다(표시의 도형은 공용이라 그대로 둠).
      if (child instanceof Line) child.geometry.dispose()
    }
    markers.clear()
  }

  // [성능] "필요할 때만" 그립니다(매 프레임 무조건 그리지 않음).
  // - 자동 회전 중에는 매 프레임 이어 그립니다. 감속이 걸린 첫 몇 프레임은 이동량이 작아
  //   controls.update()가 거짓을 돌려주므로 그 값에만 기대지 않고 autoRotate도 함께 봅니다.
  // - 끌고 놓은 뒤의 감속은 update()가 참인 동안 이어 그립니다.
  // - 끌기·확대는 controls의 change 이벤트로, 장면 값 변경은 아래 각 메서드가 다시 그리기를 요청합니다.
  function render(): void {
    pending = 0
    if (!running) return
    const moving = controls.update()
    renderer.render(scene, camera)
    if (moving || controls.autoRotate) requestRender()
  }
  function requestRender(): void {
    if (!pending && running) pending = requestAnimationFrame(render)
  }
  controls.addEventListener('change', requestRender)
  // WebGL 문맥을 잃었다가 되찾으면 three.js가 상태는 되살리지만 그리지는 않습니다. 멈춰 있던 장면도 한 장 다시 그립니다.
  canvas.addEventListener('webglcontextrestored', requestRender)
  requestRender()

  function buildOrbits(orbits: GlobeOrbit[]): void {
    clearOrbits()
    for (const orbit of orbits) {
      // 점이 둘 이상이어야 선이 됩니다.
      if (orbit.path.length > 1) {
        const geometry = new BufferGeometry().setFromPoints(orbit.path.map(([x, y, z]) => new Vector3(x, y, z)))
        orbitGroup.add(new Line(geometry, orbit.military ? militaryOrbitMaterial : orbitMaterial))
      }
      // 모델이 있으면 복제(도형·재질은 원본과 함께 씀), 없으면 공용 도형과 재질로 기본 표시를 만듭니다.
      const model = orbit.military ? models.military : models.satellite
      const marker =
        model?.clone() ??
        new Mesh(orbit.military ? militaryGeometry : markerGeometry, orbit.military ? militaryMarkerMaterial : markerMaterial)
      // 위치를 받기 전에는 숨겨 둡니다.
      marker.visible = false
      markers.set(orbit.id, marker)
      orbitGroup.add(marker)
    }
  }

  function placeMarkers(positions: Map<number, ScenePoint | null>): void {
    for (const [id, marker] of markers) {
      const position = positions.get(id)
      marker.visible = Boolean(position)
      // ...position: [x, y, z] 배열을 인자 셋으로 펼쳐 넘깁니다.
      if (position) marker.position.set(...position)
    }
  }

  // glTF 모델은 빛을 받는 재질이라, 처음 하나가 도착했을 때 빛을 켭니다(기본 표현은 빛 계산 없는 재질이라 영향 없음).
  function addLights(): void {
    if (lit) return
    lit = true
    const sun = new DirectionalLight(0xffffff, 2.5)
    sun.position.set(5, 3, 5)
    scene.add(new AmbientLight(0xffffff, 0.6), sun)
  }

  // 모델을 늦게 받아 붙입니다. 장면을 먼저 기본 표현으로 보여 주고, 도착하면 바꿉니다. 그 사이 장면을 닫았으면 바로 버립니다.
  function attach(model: Object3D | null, apply: (model: Object3D) => void): void {
    if (!model) return
    if (!running) return disposeModel(model)
    addLights()
    apply(model)
    requestRender()
  }
  void loadModel('earth', 1).then((model) =>
    attach(model, (earthModel) => {
      models.earth = earthModel
      // 경위선 지구를 빼고 모델을 넣습니다. earth 묶음째 돌리므로 자전은 그대로 적용됩니다.
      earth.remove(occluder, grid)
      earth.add(earthModel)
    }),
  )
  // 위성 표시는 기본 표시와 같은 크기(구 0.06, 마름모 0.1)에 맞춥니다.
  const rebuildMarkers = () => {
    buildOrbits(lastOrbits)
    placeMarkers(lastPositions)
  }
  void loadModel('satellite', 0.06).then((model) =>
    attach(model, (satellite) => {
      models.satellite = satellite
      rebuildMarkers()
    }),
  )
  void loadModel('satellite-military', 0.1).then((model) =>
    attach(model, (military) => {
      models.military = military
      rebuildMarkers()
    }),
  )

  return {
    setOrbits(orbits) {
      requestRender()
      lastOrbits = orbits
      buildOrbits(orbits)
    },
    setPositions(positions) {
      requestRender()
      lastPositions = positions
      placeMarkers(positions)
    },
    setColors(next) {
      requestRender()
      occluderMaterial.color.set(next.paper)
      gridMaterial.color.set(next.line)
      orbitMaterial.color.set(next.signal)
      markerMaterial.color.set(next.signal)
      militaryOrbitMaterial.color.set(next.alert)
      militaryMarkerMaterial.color.set(next.alert)
    },
    setEarthRotation(radians) {
      requestRender()
      // y축(남북 축) 둘레로 돌립니다.
      earth.rotation.y = radians
    },
    rotate(radians) {
      requestRender()
      // 카메라가 바라보는 점(target)에서 카메라까지의 벡터를 세로축 둘레로 돌려 새 위치를 구합니다.
      const offset = camera.position.clone().sub(controls.target)
      offset.applyAxisAngle(new Vector3(0, 1, 0), radians)
      camera.position.copy(controls.target).add(offset)
    },
    zoom(factor) {
      requestRender()
      const offset = camera.position.clone().sub(controls.target)
      // 거리를 factor배로 하되 허용 범위 안으로 가둡니다.
      const distance = Math.min(controls.maxDistance, Math.max(controls.minDistance, offset.length() * factor))
      camera.position.copy(controls.target).add(offset.setLength(distance))
    },
    setAutoRotate(on) {
      requestRender()
      controls.autoRotate = on
      // 모션이 꺼져 있으면 감속(미끄러짐)도 끕니다.
      controls.enableDamping = on
    },
    resize(nextWidth, nextHeight) {
      requestRender()
      width = Math.max(1, nextWidth)
      height = Math.max(1, nextHeight)
      // 세 번째 인자 false: 캔버스의 CSS 크기는 건드리지 않습니다(CSS가 정함).
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      // 가로세로비를 바꾼 뒤에는 투영 행렬을 다시 계산해야 반영됩니다.
      camera.updateProjectionMatrix()
    },
    dispose() {
      running = false
      cancelAnimationFrame(pending)
      controls.removeEventListener('change', requestRender)
      canvas.removeEventListener('webglcontextrestored', requestRender)
      clearOrbits()
      controls.dispose()
      // three.js는 도형·재질을 자동으로 지우지 않습니다. 만든 것은 직접 dispose해야 GPU 메모리가 풀립니다.
      grid.geometry.dispose()
      occluder.geometry.dispose()
      markerGeometry.dispose()
      militaryGeometry.dispose()
      for (const material of [occluderMaterial, gridMaterial, orbitMaterial, militaryOrbitMaterial, markerMaterial, militaryMarkerMaterial])
        material.dispose()
      // 모델의 복제본은 원본과 도형·재질을 함께 쓰므로 원본만 치우면 됩니다.
      for (const model of Object.values(models)) disposeModel(model)
      renderer.dispose()
      // dispose()만으로는 브라우저가 WebGL 문맥을 쥐고 있으므로 바로 돌려줍니다(보기를 여닫을 때마다 쌓이지 않게).
      renderer.forceContextLoss()
    },
  }
}
