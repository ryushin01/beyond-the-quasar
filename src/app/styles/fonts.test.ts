// fonts 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 화면에 쓰는 한글·기호가 줄인 글꼴 파일에 모두 들어 있는지 확인합니다(글자를 바꾸고 bun run fonts를 잊는 실수를 잡음).

import { execFileSync } from 'node:child_process'

import { expect, it } from 'vitest'

it('화면 글자 파일에 소스의 한글·기호가 모두 들어 있다 (빠졌으면 bun run fonts)', () => {
  const output = execFileSync('node', ['scripts/build-fonts.mjs', '--check'], { encoding: 'utf8' })
  expect(output).toContain('OK')
})
