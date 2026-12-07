// Lenis: 휠 스크롤을 부드럽게 이어 주는 라이브러리입니다(브라우저의 진짜 스크롤 위치를 그대로 씀).
import Lenis from 'lenis'
import { onBeforeUnmount, onMounted, watch } from 'vue'

import { gsap, ScrollTrigger } from './gsap'
import { useMotionPreference } from './preference'

// 앱에 하나만 두는 Lenis 인스턴스. 꺼져 있으면 null입니다.
let lenis: Lenis | null = null

// 요소가 화면 맨 위에 오도록 스크롤합니다. 부드러운 스크롤이 꺼져 있으면 바로 이동합니다.
export function scrollToElement(element: HTMLElement): void {
  // 요소의 문서 기준 위치 = 화면 기준 위치 + 지금 스크롤한 양
  const top = element.getBoundingClientRect().top + window.scrollY
  if (lenis) lenis.scrollTo(top)
  else window.scrollTo(0, top)
}

// id로 찾은 구역으로 이동하고 초점도 그 구역으로 옮깁니다. 진행 표시·목차의 '이동' 버튼이 씁니다.
// 구역에는 tabindex="-1"이 있어야 초점을 받을 수 있습니다.
export function goToSection(id: string): void {
  const target = document.getElementById(id)
  if (!target) return
  scrollToElement(target)
  // preventScroll: 초점을 주면서 브라우저가 화면을 한 번 더 끌어당기지 않게 합니다.
  target.focus({ preventScroll: true })
}

// 페이지 단위 부드러운 스크롤을 켜는 컴포저블입니다. App.vue에서 한 번 부릅니다.
// 네이티브 스크롤을 그대로 쓰므로 키보드(스페이스·화살표·Page Down) 조작은 변하지 않습니다.
export function useSmoothScroll(): void {
  const { enabled } = useMotionPreference()
  // GSAP 시계(초)를 Lenis(밀리초)에 전달하는 함수. 두 라이브러리가 같은 박자로 움직이게 합니다.
  const raf = (time: number): void => lenis?.raf(time * 1000)

  function start(): void {
    // 이미 켜져 있으면 다시 만들지 않습니다.
    if (lenis) return
    // duration: 멈출 때까지 걸리는 시간(초), easing: 처음에 빠르고 끝에 느려지는 곡선
    lenis = new Lenis({ duration: 1.1, easing: (t) => 1 - Math.pow(1 - t, 4) })
    // Lenis가 스크롤할 때마다 ScrollTrigger에 위치를 알려 줍니다.
    lenis.on('scroll', ScrollTrigger.update)
    // GSAP의 프레임 시계에 Lenis를 태웁니다.
    gsap.ticker.add(raf)
    // 탭이 느려졌을 때 GSAP이 시간을 건너뛰는 보정을 꺼, 스크롤과 연출이 어긋나지 않게 합니다.
    gsap.ticker.lagSmoothing(0)
  }

  function stop(): void {
    gsap.ticker.remove(raf)
    lenis?.destroy()
    lenis = null
  }

  // 화면에 붙은 뒤, 모션 허용 상태에 맞춰 켜고 끕니다(immediate로 지금 상태도 즉시 반영).
  onMounted(() => {
    watch(enabled, (on) => (on ? start() : stop()), { immediate: true })
  })
  // 컴포넌트가 사라지기 전에 정리합니다.
  onBeforeUnmount(stop)
}
