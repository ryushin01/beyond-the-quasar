import type { SkyScene } from './sky-scene'
import { projectToView, viewScale, type Compass, type ViewFrame } from './sky-view'

// 캔버스 좌표의 사각형. 이름표나 화면 위 글자가 차지한 자리를 나타냅니다.
export interface LabelBox {
  left: number
  right: number
  top: number
  bottom: number
}

// 하늘 한 장을 그릴 때 넘기는 옵션
export interface SkyPaintOptions {
  // 캔버스 크기와 바라보는 방위
  view: ViewFrame
  // 반짝임의 박자에 쓰는 시각(ms)
  time: number
  // 반짝일지. 모션이 꺼져 있으면 고른 밝기로 그립니다.
  twinkle: boolean
  // 별자리선을 그려 나간 정도(0~1). 1이 되어야 이름표를 답니다.
  reveal: number
  // 화면 위 글자(제목·시계 등)가 차지해, 이름표를 놓지 않을 자리
  reserved: readonly LabelBox[]
  // 동서남북 글자(번역된 것)
  compass: Record<Compass, string>
}

// 별자리 이름을 놓을 자리
interface NameAnchor {
  text: string
  x: number
  y: number
}

// 캔버스는 CSS 변수를 쓸 수 없어 강조색 --signal(#1a3fe0)의 값을 그대로 적습니다. 글꼴 목록도 CSS와 같게 맞춥니다.
const LINE = 'rgb(26 63 224 / 0.62)'
const PLANET = '#1a3fe0'
const MONO = '"Roboto Mono Variable", "BTQ Coding", "Nanum Gothic Coding", monospace'
const DISPLAY = '"Saira Condensed", "Orbit", system-ui, sans-serif'
// 방위 글자를 놓을 네 방향: [방위각, 이름]
const COMPASS_POINTS: readonly (readonly [number, Compass])[] = [
  [0, 'north'],
  [90, 'east'],
  [180, 'south'],
  [270, 'west'],
]

// 하늘 한 장을 그립니다.
// 순서: 배경 별 → 별자리선 → 지평선(땅) → 방위 → 달·행성 → 밝은 별 → 별자리 이름
// 이름표는 "먼저 놓인 것"과 겹치지 않을 때만 답니다. 그래서 중요한 것(방위, 천체)부터 자리를 잡습니다.
export function paintSky(ctx: CanvasRenderingContext2D, scene: SkyScene, options: SkyPaintOptions): void {
  const { view } = options
  ctx.clearRect(0, 0, view.width, view.height)
  paintField(ctx, scene, options)
  const names = paintConstellations(ctx, scene, view, options.reveal)
  paintHorizon(ctx, view)
  // 이미 차지된 자리 목록. 화면 위 글자의 자리에서 시작해, 이름표를 놓을 때마다 늘어납니다.
  const taken = [...options.reserved]
  paintCompass(ctx, view, taken, options.compass)
  paintBodies(ctx, scene, view, taken, options.reveal)
  paintStars(ctx, scene, view, taken, options.reveal)
  paintConstellationNames(ctx, names, taken, view.width)
}

// 이름표를 (x, y)에 놓을 수 있는지 봅니다. 화면 안이고 앞서 놓인 자리와 겹치지 않으면 그 자리를 차지하고 true를 돌려줍니다.
export function placeLabel(taken: LabelBox[], x: number, y: number, labelWidth: number, width: number): boolean {
  // 글자는 y(밑선)에서 위로 14px, 아래로 4px쯤을 차지한다고 봅니다.
  const box = { left: x, right: x + labelWidth, top: y - 14, bottom: y + 4 }
  // 화면 밖으로 잘리는 이름표는 그리지 않습니다.
  if (box.left < 0 || box.right > width) return false
  // 두 사각형이 겹치는 조건: 가로로도 세로로도 서로 걸쳐 있을 때
  if (taken.some((item) => box.left < item.right && box.right > item.left && box.top < item.bottom && box.bottom > item.top)) return false
  taken.push(box)
  return true
}

// 배경 별: 작은 흰 네모를 흩뿌리고, 별마다 다른 박자로 밝기를 바꿉니다.
function paintField(ctx: CanvasRenderingContext2D, scene: SkyScene, { view, time, twinkle }: SkyPaintOptions): void {
  ctx.fillStyle = '#fff'
  for (const star of scene.field) {
    // 지평선 아래의 별은 건너뜁니다.
    if (star.altitude < 0) continue
    const point = projectToView(star, view)
    // 시야 뒤쪽이거나 화면 밖이면 건너뜁니다.
    if (!point || point.x < 0 || point.x > view.width || point.y < 0 || point.y > view.height) continue
    // 사인 곡선으로 0.3~1.0 사이를 오가게 합니다. phase가 달라 별마다 엇박자로 반짝입니다.
    const brightness = twinkle ? 0.65 + 0.35 * Math.sin(time / 700 + star.phase) : 0.8
    // 큰 별일수록 진하게
    ctx.globalAlpha = Math.min(1, 0.5 + star.size * 0.5) * brightness
    ctx.fillRect(point.x, point.y, star.size, star.size)
  }
  ctx.globalAlpha = 1
}

// 별자리선과 별자리의 별(점)을 그리고, 이름을 놓을 자리를 돌려줍니다.
function paintConstellations(ctx: CanvasRenderingContext2D, scene: SkyScene, view: ViewFrame, reveal: number): NameAnchor[] {
  const names: NameAnchor[] = []
  const { constellations } = scene
  ctx.lineWidth = 1
  constellations.forEach((constellation, index) => {
    // 별자리마다 그리기 시작하는 때를 조금씩 늦춥니다(전체 진행의 0~60% 사이에 차례로 출발해 40% 동안 그림).
    const start = (index / constellations.length) * 0.6
    // 이 별자리의 진행률(0~1)
    const local = Math.min(1, Math.max(0, (reveal - start) / 0.4))
    if (local <= 0) return
    // 선의 점마다 화면 좌표를 미리 구합니다. 지평선 아래 8°보다 낮은 점은 그리지 않습니다.
    const placed = constellation.paths.map((path) =>
      path.map((point) => ({ point, screen: point.altitude > -8 ? projectToView(point, view) : null })),
    )

    ctx.strokeStyle = LINE
    ctx.beginPath()
    for (const path of placed) {
      const segments = path.length - 1
      // 진행률만큼의 마디까지 그립니다. 예) 마디 5개에 진행률 0.5면 2.5마디
      const shown = segments * local
      for (let i = 0; i < segments && i < shown; i += 1) {
        const a = path[i]!.screen
        const b = path[i + 1]!.screen
        if (!a || !b) continue
        // 마지막 마디는 일부만(0.5마디) 그려, 선이 자라는 것처럼 보이게 합니다.
        const ratio = Math.min(1, shown - i)
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(a.x + (b.x - a.x) * ratio, a.y + (b.y - a.y) * ratio)
      }
    }
    ctx.stroke()

    // 별(점)을 찍으면서, 이름을 놓을 자리(점들의 평균 위치)를 구합니다.
    ctx.fillStyle = '#fff'
    let sumX = 0
    let sumY = 0
    // 가장 아래에 있는 점의 y(화면 y는 아래로 커지므로 가장 큰 값)
    let lowest = -Infinity
    let count = 0
    for (const { point, screen } of placed.flat()) {
      if (!screen || point.altitude < 0) continue
      ctx.beginPath()
      ctx.arc(screen.x, screen.y, 1.5, 0, Math.PI * 2)
      ctx.fill()
      sumX += screen.x
      sumY += screen.y
      lowest = Math.max(lowest, screen.y)
      count += 1
    }
    // 다 그려졌고 보이는 점이 둘 이상이면 이름을 답니다. 자리는 별자리 아래쪽(가장 낮은 점 아래 20px, 너무 멀어지지 않게 제한)
    if (count >= 2 && local === 1)
      names.push({ text: constellation.name.toUpperCase(), x: sumX / count, y: Math.min(lowest + 20, sumY / count + 70) })
  })
  return names
}

// 별자리 이름을 씁니다. 다른 이름표와 겹치면 건너뜁니다.
function paintConstellationNames(ctx: CanvasRenderingContext2D, names: NameAnchor[], taken: LabelBox[], width: number): void {
  ctx.font = `500 11px ${MONO}`
  ctx.textAlign = 'left'
  ctx.fillStyle = 'rgb(213 213 213 / 0.74)'
  for (const name of names) {
    // 글자 폭을 재서 가운데 정렬 위치를 구합니다.
    const labelWidth = ctx.measureText(name.text).width
    const left = name.x - labelWidth / 2
    if (placeLabel(taken, left, name.y, labelWidth, width)) ctx.fillText(name.text, left, name.y)
  }
}

// 지평선과 그 아래의 땅(검은색)을 그립니다. 지평선 아래로 내려간 별과 선을 가리는 역할도 합니다.
function paintHorizon(ctx: CanvasRenderingContext2D, view: ViewFrame): void {
  const scale = viewScale(view.width, view.height)
  // 바라보는 방위의 좌우 130°를 4° 간격으로 찍어 지평선 곡선을 만듭니다(투영 때문에 화면에서는 휘어 보임).
  const samples: { x: number; y: number }[] = []
  for (let offset = -130; offset <= 130; offset += 4) {
    const point = projectToView({ altitude: 0, azimuth: view.heading + offset }, view)
    if (point) samples.push(point)
  }
  if (samples.length < 2) return
  // 땅: 지평선을 따라간 뒤 화면 아래로 내려가 닫은 도형을 검게 칠합니다.
  ctx.beginPath()
  samples.forEach((point, index) => (index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y)))
  ctx.lineTo(samples[samples.length - 1]!.x, view.height + scale)
  ctx.lineTo(samples[0]!.x, view.height + scale)
  ctx.closePath()
  ctx.fillStyle = '#000'
  ctx.fill()

  // 지평선: 옅은 흰 선
  ctx.beginPath()
  samples.forEach((point, index) => (index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y)))
  ctx.strokeStyle = 'rgb(255 255 255 / 0.34)'
  ctx.stroke()
}

// 지평선 위에 동서남북 글자를 씁니다.
function paintCompass(ctx: CanvasRenderingContext2D, view: ViewFrame, taken: LabelBox[], labels: Record<Compass, string>): void {
  ctx.fillStyle = '#fff'
  ctx.font = `500 12px ${MONO}`
  ctx.textAlign = 'left'
  for (const [azimuth, key] of COMPASS_POINTS) {
    const point = projectToView({ altitude: 0, azimuth }, view)
    if (!point) continue
    if (placeLabel(taken, point.x - 6, point.y - 8, 12, view.width)) ctx.fillText(labels[key], point.x - 6, point.y - 8)
  }
}

// 밝은 별을 그리고 이름표를 답니다.
function paintStars(ctx: CanvasRenderingContext2D, scene: SkyScene, view: ViewFrame, taken: LabelBox[], reveal: number): void {
  ctx.textAlign = 'left'
  ctx.font = `600 15px ${DISPLAY}`
  // 밝은 별(등급이 작은 별)부터 그려, 이름표 자리를 먼저 차지하게 합니다. [...]로 복사해 원본 순서는 건드리지 않습니다.
  const ordered = [...scene.stars].sort((a, b) => a.magnitude - b.magnitude)
  for (const star of ordered) {
    if (star.altitude < 0) continue
    const point = projectToView(star, view)
    if (!point) continue
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    // 밝을수록 크게(최소 반지름 1.8px)
    ctx.arc(point.x, point.y, Math.max(1.8, 3.4 - star.magnitude * 0.9), 0, Math.PI * 2)
    ctx.fill()
    // 별자리선이 다 그려진 뒤에만, 자리가 비어 있으면 이름을 씁니다.
    if (reveal === 1 && placeLabel(taken, point.x + 7, point.y - 5, ctx.measureText(star.name).width, view.width)) {
      ctx.fillText(star.name, point.x + 7, point.y - 5)
    }
  }
}

// 달과 행성을 그리고 이름표를 답니다. 달은 크고 흰색, 행성은 작고 강조색입니다.
function paintBodies(ctx: CanvasRenderingContext2D, scene: SkyScene, view: ViewFrame, taken: LabelBox[], reveal: number): void {
  ctx.font = `600 15px ${DISPLAY}`
  for (const body of scene.bodies) {
    if (body.altitude < 0) continue
    const point = projectToView(body, view)
    if (!point) continue
    const isMoon = body.name === 'Moon'
    const color = isMoon ? '#fff' : PLANET
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(point.x, point.y, isMoon ? 7 : 3, 0, Math.PI * 2)
    ctx.fill()
    if (reveal === 1 && placeLabel(taken, point.x + 11, point.y - 7, ctx.measureText(body.name).width, view.width)) {
      ctx.fillText(body.name, point.x + 11, point.y - 7)
    }
  }
}
