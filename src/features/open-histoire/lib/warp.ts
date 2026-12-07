// 워프(초광속 이동) 연출의 별 하나
interface WarpStar {
  // 화면 중심 기준 위치(원근을 적용하기 전)
  x: number
  y: number
  // 깊이: 1은 멀리, 0에 가까울수록 눈앞
  z: number
  // 색을 고르는 0~1 값
  hue: number
}

// 매 프레임 넘겨받는 연출 상태(GSAP이 시간에 따라 바꿔 줌)
export interface WarpState {
  // 한 프레임에 줄어드는 깊이(클수록 빠름)
  speed: number
  // 가운데 빛의 세기(0~1)
  glow: number
}

// 별 개수
const STAR_COUNT = 520
// 이보다 가까워진 별은 지나간 것으로 보고 다시 멀리 보냅니다.
const NEAR = 0.02
// 빛줄기 길이(속도의 몇 배만큼 뒤로 꼬리를 그릴지)
const TRAIL = 2.4

// 별 하나를 무작위 위치에 만듭니다. random을 인자로 받아 테스트에서 고정된 난수를 넣을 수 있습니다.
function createStar(random: () => number, spread = 1): WarpStar {
  // 중심에서의 방향과 거리
  const angle = random() * Math.PI * 2
  const radius = 0.08 + random() * spread
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, z: 0.15 + random() * 0.85, hue: random() }
}

// 원근에 맞춰 늘어나는 빛줄기를 그리는 2D 워프 필드를 준비하고, "한 프레임 그리기" 함수를 돌려줍니다.
export function createWarpField(canvas: HTMLCanvasElement, random: () => number = Math.random): (state: WarpState) => void {
  const context = canvas.getContext('2d')
  // 캔버스를 못 쓰는 환경이면 아무것도 하지 않는 함수를 돌려줍니다.
  if (!context) return () => {}
  // 고해상도 화면에서도 선명하게 그리되, 너무 커지지 않게 1.5배까지만 씁니다(성능).
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
  const width = window.innerWidth
  const height = window.innerHeight
  // 캔버스의 실제 픽셀 수를 배율만큼 키우고
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)
  // 좌표는 CSS 픽셀 그대로 쓸 수 있게 배율을 곱해 둡니다.
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  // 선 끝을 둥글게
  context.lineCap = 'round'
  const stars = Array.from({ length: STAR_COUNT }, () => createStar(random))
  const centerX = width / 2
  const centerY = height / 2
  // 별이 퍼지는 범위(화면의 긴 쪽 절반)
  const reach = Math.max(width, height) * 0.5

  return ({ speed, glow }) => {
    // 앞 프레임을 완전히 지우지 않고 반투명한 어둠을 덧칠해 잔상을 남깁니다.
    context.fillStyle = 'rgb(0 2 12 / 0.34)'
    context.fillRect(0, 0, width, height)
    // lighter: 겹친 빛이 더해져 밝아지는 합성 방식
    context.globalCompositeOperation = 'lighter'
    for (const star of stars) {
      // 꼬리 끝의 깊이(조금 전 위치보다 더 뒤)
      const previousZ = star.z + speed * TRAIL
      // 별을 앞으로 당깁니다.
      star.z -= speed
      // 지나간 별은 새 위치에서 다시 시작합니다(가장 먼 곳에서).
      if (star.z < NEAR) Object.assign(star, createStar(random), { z: 1 })
      // 원근 투영: 깊이로 나누면 가까울수록 중심에서 멀어집니다.
      const x = centerX + (star.x / star.z) * reach
      const y = centerY + (star.y / star.z) * reach
      const fromX = centerX + (star.x / previousZ) * reach
      const fromY = centerY + (star.y / previousZ) * reach
      // 가까울수록 1
      const nearness = 1 - star.z
      // 별의 약 28%는 흰색, 나머지는 푸른빛. 가까울수록 진하게
      context.strokeStyle =
        star.hue > 0.72
          ? `rgb(255 255 255 / ${0.4 + nearness * 0.6})`
          : `rgb(${90 + star.hue * 90} ${130 + star.hue * 90} 255 / ${0.3 + nearness * 0.7})`
      // 가까울수록 굵게
      context.lineWidth = 0.5 + nearness * nearness * 3.2
      context.beginPath()
      context.moveTo(fromX, fromY)
      context.lineTo(x, y)
      context.stroke()
    }
    // 가운데에서 번지는 빛(도착 직전의 섬광)
    if (glow > 0) {
      const radius = reach * (0.2 + glow * 1.6)
      const gradient = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius)
      gradient.addColorStop(0, `rgb(235 241 255 / ${glow})`)
      gradient.addColorStop(0.35, `rgb(26 63 224 / ${glow * 0.7})`)
      gradient.addColorStop(1, 'rgb(0 0 0 / 0)')
      context.fillStyle = gradient
      context.fillRect(0, 0, width, height)
    }
    // 합성 방식을 기본으로 되돌립니다(다음 프레임의 어둠 덧칠을 위해).
    context.globalCompositeOperation = 'source-over'
  }
}

// "그냥 클릭"인지 판단합니다. 가운데 버튼이나 Ctrl·⌘·Shift·Alt와 함께 누른 클릭은
// 새 탭 열기 같은 브라우저 기본 동작이므로 가로채지 않습니다.
export const isPlainClick = (event: MouseEvent): boolean =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
