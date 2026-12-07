// shared/motion의 공개 창구(배럴)입니다.
// GSAP 본체·스크롤 플러그인·공통 이징
export { EASE, gsap, ScrollTrigger } from './gsap'
// 모션 허용 상태와 "인트로 끝남" 신호
export { introDone, useMotionPreference } from './preference'
// 부드러운 스크롤과 구역 이동
export { goToSection, scrollToElement, useSmoothScroll } from './smooth-scroll'
// 문서 폭이 바뀌면 ScrollTrigger 다시 계산
export { useRefreshOnDocumentWidth } from './refresh-on-width'
// 글꼴을 다 받으면 ScrollTrigger 다시 계산
export { useRefreshOnFontsLoaded } from './refresh-on-fonts'
// 보일 때만 도는 requestAnimationFrame 루프
export { useVisibleFrameLoop, type FrameLoopOptions } from './frame-loop'
// 전체 화면 WebGL 셰이더 배경 관리
export { useShaderStage, type ShaderStageOptions } from './shader-stage'
// 컴포넌트 단위 GSAP 연출 관리
export { useGsapContext, type GsapContextOptions } from './gsap-context'
// 글자 뒤섞기 효과
export { scramble } from './scramble'
