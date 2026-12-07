// EarthStage Cypress 컴포넌트 테스트입니다. jsdom은 캔버스·WebGL을 그리지 못하므로, 실제 브라우저에 컴포넌트를 띄워 정말 그려지는지 확인합니다.
// 여섯 장면이 모두 WebGL로 그려지는지, 화면을 닫으면 그리기를 멈추는지 확인합니다.

import { defineComponent, h } from 'vue'

import { CHAPTERS } from '../lib/chapters'
import EarthStage from './EarthStage.vue'

/** 무대는 부모 크기를 채우므로 높이를 준 틀 안에 띄웁니다. */
const Framed = defineComponent({
  props: { active: { type: Number, default: 0 } },
  // CI 브라우저에는 GPU가 없으므로 소프트웨어 렌더링을 허용해 셰이더 컴파일을 확인합니다.
  setup: (props) => () =>
    h('div', { style: 'position: relative; height: 480px' }, [h(EarthStage, { active: props.active, allowSoftware: true })]),
})

const isLoop = (call: { args: unknown[] }): boolean => (call.args[0] as { name?: string }).name === 'loop'

// jsdom에는 WebGL이 없어 단위 테스트는 대체 화면만 봅니다. 여기서는 여섯 장면의 셰이더가 실제로 컴파일되는지 확인합니다.
describe('EarthStage (실제 브라우저)', () => {
  CHAPTERS.forEach((chapter, index) => {
    it(`${chapter} 장면을 대체 화면 없이 WebGL로 그린다`, () => {
      cy.mount(Framed, { props: { active: index } })
      // 소프트웨어 렌더링은 느려서 내부 해상도를 가장 낮게(틀 480px의 45%) 내릴 수 있으므로 그 아래로만 떨어지지 않는지 봅니다.
      cy.get('.stage__canvas').should(($canvas) => {
        expect(($canvas[0] as HTMLCanvasElement).height, '셰이더 준비 후 크기 맞춤').to.be.greaterThan(200)
      })
      cy.get('.stage__fallback').should('not.exist')
      cy.get('.stage__canvas').should(($canvas) => {
        const gl = ($canvas[0] as HTMLCanvasElement).getContext('webgl')
        expect(gl, 'WebGL 맥락').not.to.equal(null)
        expect(gl!.isContextLost()).to.equal(false)
      })
    })
  })

  it('화면을 닫으면 그리기를 멈춘다', () => {
    cy.mount(Framed, { props: { active: 0 } }).then(({ wrapper }) => {
      cy.window().then((win) => {
        const frames = cy.spy(win, 'requestAnimationFrame')
        cy.wait(200).then(() => expect(frames.getCalls().some(isLoop)).to.equal(true))
        cy.wrap(null).then(() => wrapper.unmount())
        cy.wait(100).then(() => frames.resetHistory())
        cy.wait(300).then(() => expect(frames.getCalls().filter(isLoop)).to.have.length(0))
      })
    })
  })
})
