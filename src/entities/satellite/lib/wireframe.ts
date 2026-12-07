import type { Mission } from '../model/types'

// 3차원 점 [x, y, z]
type Point = [number, number, number]
// 두 점을 잇는 선분
type Segment = [Point, Point]

// 선 도식의 형상 종류
export type WireframeForm = 'optical' | 'dish' | 'navigation' | 'weather' | 'telescope' | 'station' | 'bus'

// 임무마다 어떤 형상으로 그릴지 정한 표입니다. 실제 위성의 모습이 아니라 임무 유형을 나타내는 도식입니다.
// Record<Mission, …>이라 임무가 새로 생기면 여기에 빠졌다고 타입 오류로 알려 줍니다.
const FORM_BY_MISSION: Record<Mission, WireframeForm> = {
  milsatcom: 'dish',
  satcom: 'dish',
  'missile-warning': 'optical',
  isr: 'optical',
  imaging: 'optical',
  pnt: 'navigation',
  weather: 'weather',
  science: 'telescope',
  crewed: 'station',
  ssa: 'bus',
  unspecified: 'bus',
}

// 임무 → 형상
export const wireframeFormOf = (mission: Mission): WireframeForm => FORM_BY_MISSION[mission]

// 상자의 모서리 12개를 선분으로 만듭니다. (cx, cy, cz)는 중심, w·h·d는 폭·높이·깊이입니다.
function box(cx: number, cy: number, cz: number, w: number, h: number, d: number): Segment[] {
  // 꼭짓점 8개를 0~7 번호로 만듭니다. 번호의 비트(1, 2, 4)가 각각 x, y, z의 +/− 쪽을 뜻합니다.
  const corner = (i: number): Point => [cx + (i & 1 ? w : -w) / 2, cy + (i & 2 ? h : -h) / 2, cz + (i & 4 ? d : -d) / 2]
  // 비트 하나만 다른 꼭짓점끼리 이으면 모서리가 됩니다.
  const edges = [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
    [0, 2],
    [1, 3],
    [4, 6],
    [5, 7],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ] as const
  return edges.map(([a, b]) => [corner(a), corner(b)])
}

// X축으로 뻗은 태양 전지판(격자무늬)을 만듭니다. cells는 세로 칸 수입니다.
function panel(fromX: number, toX: number, height: number, cells: number, y = 0, z = 0): Segment[] {
  const segments: Segment[] = []
  // 세로선: 칸 경계마다 하나씩
  for (let i = 0; i <= cells; i += 1) {
    const x = fromX + ((toX - fromX) * i) / cells
    segments.push([
      [x, y - height / 2, z],
      [x, y + height / 2, z],
    ])
  }
  // 가로선: 아래·가운데·위 세 줄
  for (const offset of [-0.5, 0, 0.5]) {
    segments.push([
      [fromX, y + height * offset, z],
      [toX, y + height * offset, z],
    ])
  }
  return segments
}

// XY 평면의 원(정다각형으로 근사). sides가 많을수록 둥급니다.
function ring(cx: number, cy: number, z: number, radius: number, sides = 20): Segment[] {
  // i번째 꼭짓점의 위치
  const at = (i: number): Point => {
    const angle = (i / sides) * Math.PI * 2
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius, z]
  }
  // 이웃한 꼭짓점끼리 잇습니다.
  return Array.from({ length: sides }, (_, i) => [at(i), at(i + 1)] as Segment)
}

// Z축으로 뻗은 원통: 양 끝의 원 두 개와 그 사이를 잇는 세로줄(ribs)
function cylinder(cx: number, cy: number, fromZ: number, toZ: number, radius: number, ribs = 8): Segment[] {
  const lines = Array.from({ length: ribs }, (_, i): Segment => {
    const angle = (i / ribs) * Math.PI * 2
    const x = cx + Math.cos(angle) * radius
    const y = cy + Math.sin(angle) * radius
    return [
      [x, y, fromZ],
      [x, y, toZ],
    ]
  })
  return [...ring(cx, cy, fromZ, radius), ...ring(cx, cy, toZ, radius), ...lines]
}

// 접시 안테나: 깊이가 다른 동심원 세 개 + 바큇살 + 가운데 급전부(막대)
function dish(z: number, radius: number): Segment[] {
  // 가장자리로 갈수록 깊어지는 포물면의 높이
  const depth = (r: number): number => z + radius * 0.45 * (r / radius) ** 2
  const rings = [0.35, 0.7, 1].flatMap((share) => ring(0, 0, depth(radius * share), radius * share, 24))
  const spokes = Array.from({ length: 12 }, (_, i): Segment => {
    const angle = (i / 12) * Math.PI * 2
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    return [
      [c * radius * 0.35, s * radius * 0.35, depth(radius * 0.35)],
      [c * radius, s * radius, depth(radius)],
    ]
  })
  return [
    ...rings,
    ...spokes,
    [
      [0, 0, z],
      [0, 0, z + radius * 0.9],
    ],
  ]
}

// 여러 형상이 함께 쓰는 부품: 본체 상자와 양쪽 날개(태양 전지판)
const BUS = box(0, 0, 0, 0.5, 0.5, 0.5)
const WINGS = [...panel(-1.5, -0.3, 0.5, 4), ...panel(0.3, 1.5, 0.5, 4)]

// 형상마다의 선분 목록. 모듈을 불러올 때 한 번만 만들어 두고 계속 씁니다.
const FORMS: Record<WireframeForm, Segment[]> = {
  // 광학: 본체 + 날개 + 망원경 통
  optical: [...BUS, ...WINGS, ...cylinder(0, 0, 0.25, 1, 0.22), ...ring(0, 0, 0.85, 0.15)],
  // 통신: 본체 + 날개 + 접시 안테나
  dish: [...BUS, ...WINGS, ...dish(0.3, 0.62)],
  // 항법: 본체 + 날개 + 안테나 기둥 4개
  navigation: [
    ...BUS,
    ...WINGS,
    ...[
      [-0.14, -0.14],
      [0.14, -0.14],
      [-0.14, 0.14],
      [0.14, 0.14],
    ].flatMap(([x, y]) => cylinder(x!, y!, 0.25, 0.65, 0.09, 4)),
  ],
  // 기상: 본체 + 한쪽 날개 + 관측기
  weather: [...BUS, ...panel(0.3, 1.6, 0.6, 4), ...cylinder(0, 0.1, 0.25, 0.6, 0.14), ...box(-0.05, -0.12, 0.38, 0.22, 0.14, 0.26)],
  // 우주 망원경: 긴 통 + 작은 날개
  telescope: [
    ...cylinder(0, 0, -0.9, 0.9, 0.34, 12),
    ...ring(0, 0, 0.45, 0.34),
    ...ring(0, 0, -0.45, 0.34),
    ...panel(-1.05, -0.34, 0.5, 2),
    ...panel(0.34, 1.05, 0.5, 2),
  ],
  // 우주 정거장: 긴 뼈대 + 모듈 + 전지판 여러 쌍
  station: [
    ...box(0, 0, 0, 2.6, 0.1, 0.1),
    ...cylinder(0, 0, -0.75, 0.75, 0.15),
    ...box(0, 0, 0.95, 0.3, 0.3, 0.3),
    ...[-1.25, -0.8, 0.8, 1.25].flatMap((x) => [...panel(x - 0.16, x + 0.16, 0.9, 1, 0.5), ...panel(x - 0.16, x + 0.16, 0.9, 1, -0.5)]),
  ],
  // 일반: 본체 + 날개 + 짧은 안테나
  bus: [
    ...BUS,
    ...WINGS,
    [
      [0, 0, 0.25],
      [0, 0, 0.75],
    ],
    ...ring(0, 0, 0.75, 0.08, 10),
  ],
}

// 형상 → 선분 목록
export const wireframeSegments = (form: WireframeForm): Segment[] => FORMS[form]

// 3D 선분들을 돌려서(yaw: 좌우 회전, pitch: 위아래 기울기) 2D SVG 경로 글자로 만듭니다.
// 화면 좌표는 x가 오른쪽, y가 아래쪽입니다.
export function wireframePath(segments: Segment[], yawDeg: number, pitchDeg: number, scale = 100): string {
  // 도 → 라디안
  const yaw = (yawDeg * Math.PI) / 180
  const pitch = (pitchDeg * Math.PI) / 180
  // 삼각함수는 점마다 다시 구하지 않게 한 번만 계산해 둡니다.
  const [cosYaw, sinYaw, cosPitch, sinPitch] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)]
  // 점 하나를 회전시켜 "x y" 글자로 만듭니다.
  const point = ([x, y, z]: Point): string => {
    // 세로축(y) 둘레로 yaw만큼 회전
    const rotatedX = x * cosYaw + z * sinYaw
    const rotatedZ = -x * sinYaw + z * cosYaw
    // 가로축(x) 둘레로 pitch만큼 기울임
    const rotatedY = y * cosPitch - rotatedZ * sinPitch
    // 깊이(z)는 버리고(직교 투영) 소수 한 자리로 줄여 경로 글자를 짧게 합니다. SVG는 y가 아래로 커지므로 부호를 뒤집습니다.
    return `${(rotatedX * scale).toFixed(1)} ${(-rotatedY * scale).toFixed(1)}`
  }
  // M(이동) → L(선 긋기)을 선분마다 이어 붙입니다.
  return segments.map(([from, to]) => `M${point(from)}L${point(to)}`).join('')
}
