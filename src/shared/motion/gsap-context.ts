import { onBeforeUnmount, onMounted, watch, type Ref, type WatchSource } from 'vue'

import { gsap, ScrollTrigger } from './gsap'
import { useMotionPreference } from './preference'

// useGsapContext에 넘기는 옵션
export interface GsapContextOptions {
  // 모션 설정 말고도 연출을 다시 만들어야 하는 조건들(언어가 바뀜, 인트로가 끝남 등)
  watch?: WatchSource[]
  // 모션 허용 여부와 상관없이, 만들기 전에 매번 할 일(상태 초기화, 정지 화면 그리기 등)
  before?: () => void
  // 만든 뒤 ScrollTrigger 위치를 다시 계산할지. 화면을 붙잡는(pin) 구역이 있을 때 씁니다.
  refresh?: boolean
}

// 컴포넌트의 GSAP 연출을 `gsap.context` 하나로 묶어 관리하는 컴포저블입니다.
// - gsap.context 안에서 만든 트윈·ScrollTrigger는 revert() 한 번으로 전부 되돌릴 수 있습니다.
// - 화면에 붙은 뒤 만들고, 모션 설정(또는 watch 조건)이 바뀌면 되돌린 뒤 다시 만들며, 사라질 때 되돌립니다.
// - 모션이 꺼져 있으면 아무것도 만들지 않습니다. 그래서 기본 CSS만으로도 완성된 화면이어야 합니다.
// root에는 useTemplateRef()로 얻은 요소 참조를 넘깁니다(아직 붙지 않았으면 null).
export function useGsapContext(
  root: Readonly<Ref<HTMLElement | null | undefined>>,
  setup: (context: gsap.Context) => void,
  options: GsapContextOptions = {},
) {
  const { enabled } = useMotionPreference()
  // 지금 살아 있는 연출 묶음
  let context: gsap.Context | undefined

  // 연출을 (다시) 만듭니다.
  function build(): void {
    // 전에 만든 것이 있으면 먼저 되돌립니다(스타일도 원래대로).
    context?.revert()
    context = undefined
    options.before?.()
    // 모션이 꺼져 있으면 여기서 끝. 화면은 기본 CSS 상태로 남습니다.
    if (!enabled.value) return
    // 두 번째 인자(범위)를 주면 setup 안의 선택자('.title' 등)가 이 컴포넌트 안에서만 찾습니다.
    context = gsap.context((self) => setup(self), root.value ?? undefined)
    if (options.refresh) ScrollTrigger.refresh()
  }

  onMounted(() => {
    // flush: 'post' → DOM이 갱신된 "뒤에" 실행합니다. 연출은 실제 요소의 크기·위치를 재야 하기 때문입니다.
    // immediate: true → 지금 상태로 즉시 한 번 만듭니다.
    watch([enabled, ...(options.watch ?? [])], build, { immediate: true, flush: 'post' })
  })
  // 사라지기 전에 되돌려, 떠난 화면의 ScrollTrigger가 남지 않게 합니다.
  onBeforeUnmount(() => {
    context?.revert()
    context = undefined
  })

  // 필요하면 밖에서 직접 다시 만들 수 있게 돌려줍니다.
  return { rebuild: build }
}
