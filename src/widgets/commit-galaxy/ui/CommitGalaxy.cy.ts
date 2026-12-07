// CommitGalaxy Cypress 컴포넌트 테스트입니다. jsdom은 캔버스·WebGL을 그리지 못하므로, 실제 브라우저에 컴포넌트를 띄워 정말 그려지는지 확인합니다.
// three.js 장면이 실제로 만들어지는지, 조작·행성계 선택·테마 전환에서 오류가 없는지, 화면을 닫으면 그리기를 멈추는지 확인합니다.

import { COMMIT_FIXTURES } from '@/entities/commit'

import CommitGalaxy from './CommitGalaxy.vue'

describe('CommitGalaxy (실제 브라우저)', () => {
  it('WebGL 장면을 만들고, 대체 안내 없이 조작 단추를 켠다', () => {
    cy.mount(CommitGalaxy, { props: { systems: COMMIT_FIXTURES } })
    cy.get('button[aria-label="가까이"]').should('be.enabled')
    cy.contains('3D 화면을 그릴 수 없습니다').should('not.exist')
    cy.get('canvas[role="img"]').should(($canvas) => {
      const canvas = $canvas[0] as HTMLCanvasElement
      const gl = canvas.getContext('webgl2')
      expect(gl, 'WebGL2 맥락').not.to.equal(null)
      expect(gl!.isContextLost()).to.equal(false)
      expect(gl!.drawingBufferWidth).to.be.greaterThan(300)
    })
  })

  it('돌리기·확대, 행성계 고르기와 풀기, 밝은·어두운 화면 전환에서 오류 없이 동작한다', () => {
    cy.mount(CommitGalaxy, { props: { systems: COMMIT_FIXTURES, selected: null } }).then(({ wrapper }) => {
      for (const name of ['왼쪽으로 돌리기', '오른쪽으로 돌리기', '가까이', '멀리']) {
        cy.get(`button[aria-label="${name}"]`).should('be.enabled').click()
      }
      // 행성계를 고르면 '전체 보기' 단추가 나옵니다.
      cy.wrap(null).then(() => wrapper.setProps({ selected: 0 }))
      cy.contains('button', '전체 보기').should('be.visible')
      cy.document().then((document) => {
        document.documentElement.dataset.theme = 'light'
      })
      cy.get('button[aria-label="가까이"]').click()
      cy.document().then((document) => {
        document.documentElement.dataset.theme = 'dark'
      })
      cy.contains('button', '전체 보기').click()
    })
  })

  it('화면을 닫으면 그리기를 멈춘다', () => {
    cy.mount(CommitGalaxy, { props: { systems: COMMIT_FIXTURES } }).then(({ wrapper }) => {
      cy.get('button[aria-label="가까이"]').should('be.enabled')
      cy.window().then((win) => {
        // 장면의 그리기 함수 이름은 render입니다. 그 함수가 예약되는지를 지켜봅니다.
        const frames = cy.spy(win, 'requestAnimationFrame')
        const sceneFrames = () => frames.getCalls().filter((call) => (call.args[0] as { name?: string }).name === 'render').length
        cy.get('button[aria-label="가까이"]').click()
        cy.wait(200).then(() => expect(sceneFrames()).to.be.greaterThan(0))
        cy.wrap(null).then(() => wrapper.unmount())
        cy.wait(100).then(() => frames.resetHistory())
        cy.wait(300).then(() => expect(sceneFrames()).to.equal(0))
      })
    })
  })
})
