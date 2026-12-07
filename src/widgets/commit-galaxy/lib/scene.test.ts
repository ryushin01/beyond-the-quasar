// scene 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 커밋 은하수의 3D 장면: jsdom에는 WebGL이 없으므로 three.js의 그리기 장치(WebGLRenderer)만 가짜로 바꾸고,
// 나머지(자료를 꼭짓점으로 옮기기, 카메라 이동, 누른 곳의 행성계 찾기, 정리)는 진짜 코드로 확인합니다.
// 실제로 화면에 그려지는지는 Cypress 컴포넌트 테스트(CommitGalaxy.cy.ts)가 봅니다.

import type { Camera, Object3D, PerspectiveCamera } from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { COMMIT_FIXTURES, galaxyPosition, groupOf, layoutSystem } from '@/entities/commit'

import { createGalaxyScene, type GalaxyBody, type GalaxyColors } from './scene'

// 가짜 그리기 장치가 받은 것을 적어 두는 곳. vi.hoisted: vi.mock보다 먼저 만들어져야 해서 파일 맨 위로 끌어올립니다.
const fake = vi.hoisted(() => ({
  // 마지막으로 그리라고 받은 장면과 카메라
  scene: undefined as Object3D | undefined,
  camera: undefined as Camera | undefined,
  renders: 0,
  disposed: 0,
  contextLost: 0,
  // 참이면 준비 단계에서 실패하는 장치를 흉내 냅니다.
  broken: false,
}))

// three.js에서 WebGLRenderer만 가짜로 바꿉니다(나머지는 진짜).
vi.mock('three', async (original) => {
  const three = await original<typeof import('three')>()
  class WebGLRenderer {
    setPixelRatio(): void {
      if (fake.broken) throw new Error('no webgl')
    }
    setSize(): void {}
    render(scene: Object3D, camera: Camera): void {
      fake.scene = scene
      fake.camera = camera
      fake.renders += 1
    }
    dispose(): void {
      fake.disposed += 1
    }
    forceContextLoss(): void {
      fake.contextLost += 1
    }
  }
  return { ...three, WebGLRenderer }
})

const COLORS: GalaxyColors = { ink: '#ffffff', muted: '#a3a3a3', signal: '#1a3fe0', alert: '#ffb224' }

// 견본 저장소 둘을 장면이 받는 모양으로 바꿉니다(컴포넌트가 하는 일과 같음).
const bodies: GalaxyBody[] = COMMIT_FIXTURES.map((system, index) => {
  const layout = layoutSystem(system)
  return {
    center: galaxyPosition(index, COMMIT_FIXTURES.length),
    positions: layout.positions,
    groups: system.commits.map((row) => groupOf(row[1])),
    merges: system.commits.map((row) => row[3] === 1),
    mainline: layout.mainline,
    arcs: layout.arcs,
  }
})

// 잠깐 쉽니다.
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
// 새 프레임이 실제로 그려질 때까지 기다립니다. 정해진 시간만 기다리면 컴퓨터가 바쁠 때 아직 그려지지 않았을 수 있어,
// 그린 횟수가 count만큼 늘 때까지(최대 3초) 확인합니다.
async function frames(count = 1): Promise<void> {
  const goal = fake.renders + count
  const deadline = Date.now() + 3000
  while (fake.renders < goal && Date.now() < deadline) await pause(10)
}
// 장면 안의 물체에서 꼭짓점 수를 읽습니다.
const vertexCount = (object: Object3D | undefined): number =>
  object && 'geometry' in object
    ? ((object.geometry as { getAttribute(name: string): { count: number } | undefined }).getAttribute('position')?.count ?? 0)
    : 0
const camera = () => fake.camera as PerspectiveCamera

describe('createGalaxyScene', () => {
  let canvas: HTMLCanvasElement

  beforeEach(() => {
    Object.assign(fake, { scene: undefined, camera: undefined, renders: 0, disposed: 0, contextLost: 0, broken: false })
    canvas = document.createElement('canvas')
    document.body.append(canvas)
    // 캔버스가 화면의 (0, 0)에서 800×600을 차지한다고 알려 줍니다(누른 곳 계산에 씀).
    canvas.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 800,
      height: 600,
      right: 800,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
  })
  afterEach(() => canvas.remove())

  it('커밋·별·선을 꼭짓점으로 옮겨 그린다', async () => {
    const scene = createGalaxyScene(canvas, COLORS)
    scene.resize(800, 600)
    scene.setBodies(bodies)
    await frames()
    expect(fake.renders).toBeGreaterThan(0)
    const counts = fake.scene!.children.map((child) => vertexCount(child))
    // 순서: 먼지 별, 본선 선, 가지 선, 커밋 점, 별, 고른 행성계의 테두리
    // 커밋 11개, 별 2개. 본선은 (4 - 1) + (3 - 1)토막, 가지는 커밋 2개짜리 둘이라 3토막씩 = 토막마다 꼭짓점 2개
    expect(counts.slice(1, 5)).toEqual([(3 + 2) * 2, (3 + 3) * 2, 11, 2])
    expect(counts[0]).toBe(1400)
    scene.dispose()
  })

  it('행성계를 고르면 그 가운데를 바라보고, 화면 가운데를 누르면 그 행성계가 골라진다', async () => {
    const scene = createGalaxyScene(canvas, COLORS)
    scene.resize(800, 600)
    scene.setBodies(bodies)
    scene.focus(1, false)
    await frames()
    // 고른 행성계는 화면 가운데에 옵니다.
    expect(scene.pick(400, 300)).toBe(1)
    // 구석에는 가까운 행성계가 없습니다.
    expect(scene.pick(4, 4)).toBeNull()
    // 다가가면 은하 전체를 볼 때보다 카메라가 가깝습니다.
    const near = camera().position.length()
    scene.focus(null, false)
    await frames()
    expect(camera().position.length()).toBeGreaterThan(near * 0.9)
    expect(camera().position.y).toBeCloseTo(67, 0)
    scene.dispose()
  })

  it('다가가는 움직임을 켜면 여러 프레임에 걸쳐 조금씩 간다', async () => {
    const scene = createGalaxyScene(canvas, COLORS)
    scene.resize(800, 600)
    scene.setBodies(bodies)
    await frames()
    const start = camera().position.clone()
    scene.focus(0, true)
    await frames(2)
    const center = bodies[0]!.center
    const distance = () => Math.hypot(camera().position.x - center[0], camera().position.y - center[1], camera().position.z - center[2])
    const early = distance()
    // 아직 도착하지 않았지만 출발한 자리에서는 움직였습니다.
    expect(camera().position.distanceTo(start)).toBeGreaterThan(0)
    await frames(8)
    expect(distance()).toBeLessThan(early)
    scene.dispose()
  })

  it('돌리기는 세로축 둘레로 돌리고, 확대는 거리를 한도 안에서 바꾼다', async () => {
    const scene = createGalaxyScene(canvas, COLORS)
    scene.resize(800, 600)
    await frames()
    const before = camera().position.clone()
    scene.rotate(Math.PI / 2)
    await frames()
    // 높이는 그대로, 수평 거리도 그대로(둘레를 돌았을 뿐)
    expect(camera().position.y).toBeCloseTo(before.y, 3)
    expect(Math.hypot(camera().position.x, camera().position.z)).toBeCloseTo(Math.hypot(before.x, before.z), 3)
    expect(camera().position.x).not.toBeCloseTo(before.x, 1)
    const far = camera().position.length()
    scene.zoom(0.5)
    await frames()
    expect(camera().position.length()).toBeCloseTo(far / 2, 1)
    // 아무리 당겨도 가장 가까운 거리(3)보다 가까워지지 않습니다.
    scene.zoom(0.0001)
    await frames()
    expect(camera().position.length()).toBeCloseTo(3, 1)
    scene.dispose()
  })

  it('좁은 화면(세로로 긴 화면)에서는 은하 전체가 들어오도록 더 물러난다', async () => {
    const scene = createGalaxyScene(canvas, COLORS)
    scene.resize(800, 600)
    await frames()
    const wide = camera().position.length()
    scene.resize(390, 600)
    await frames()
    expect(camera().position.length()).toBeGreaterThan(wide * 1.5)
    // 손으로 확대한 뒤에는 화면 크기가 바뀌어도 카메라를 옮기지 않습니다.
    scene.zoom(0.5)
    await frames()
    const zoomed = camera().position.length()
    scene.resize(800, 600)
    await frames()
    expect(camera().position.length()).toBeCloseTo(zoomed, 3)
    scene.dispose()
  })

  it('색을 바꾸거나 자동 회전을 켜도 오류 없이 다시 그린다', async () => {
    const scene = createGalaxyScene(canvas, COLORS)
    scene.resize(800, 600)
    scene.setBodies(bodies)
    await frames()
    const before = fake.renders
    scene.setColors({ ink: '#000000', muted: '#5a5a5a', signal: '#1a3fe0', alert: '#8a5200' })
    scene.setAutoRotate(true)
    await frames(4)
    // 자동 회전 중에는 프레임마다 계속 그립니다.
    expect(fake.renders).toBeGreaterThan(before + 2)
    scene.setAutoRotate(false)
    scene.dispose()
  })

  it('정리하면 그리기를 멈추고 WebGL 문맥을 돌려준다', async () => {
    const scene = createGalaxyScene(canvas, COLORS)
    scene.setAutoRotate(true)
    await frames()
    scene.dispose()
    const after = fake.renders
    await pause(120)
    expect(fake.renders).toBe(after)
    expect(fake.disposed).toBe(1)
    expect(fake.contextLost).toBe(1)
  })

  it('준비하다 실패하면 잡아 둔 문맥을 돌려주고 오류를 그대로 알린다', () => {
    fake.broken = true
    expect(() => createGalaxyScene(canvas, COLORS)).toThrow('no webgl')
    expect(fake.disposed).toBe(1)
    expect(fake.contextLost).toBe(1)
  })
})
