// GSAP: 숫자·스타일을 시간에 따라 부드럽게 바꿔 주는 애니메이션 라이브러리입니다.
import gsap from 'gsap'
// ScrollTrigger: 스크롤 위치에 맞춰 애니메이션을 시작·진행시키는 GSAP 플러그인입니다.
import { ScrollTrigger } from 'gsap/ScrollTrigger'

// 플러그인은 한 번 등록해야 쓸 수 있습니다.
// Histoire가 스토리를 모으는 환경(Node)에는 window나 matchMedia가 없으므로, 브라우저일 때만 등록합니다.
if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') gsap.registerPlugin(ScrollTrigger)

// 프로젝트 공통 이징(움직임의 가속·감속 곡선)입니다. "빠르게 나와 정확히 멈추는" 느낌으로 통일합니다.
export const EASE = {
  // 빠르게 출발해 부드럽게 멈춤
  out: 'expo.out',
  // 천천히 출발 → 빠르게 → 천천히 멈춤
  inOut: 'expo.inOut',
  // out보다 덜 급한 감속
  soft: 'power3.out',
} as const

// 다른 파일은 'gsap' 패키지가 아니라 여기서 가져갑니다(플러그인 등록이 빠지지 않게).
export { gsap, ScrollTrigger }
