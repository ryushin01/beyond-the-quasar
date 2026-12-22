// fonts 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 화면에 쓰는 한글·기호가 줄인 글꼴 파일에 모두 들어 있는지 확인합니다(글자를 바꾸고 bun run fonts를 잊는 실수를 잡음).

import { execFileSync } from 'node:child_process'

import { expect, it } from 'vitest'

// 별도 node 프로세스로 소스 전체를 읽으므로 기본 제한(5초)을 넘을 수 있어 30초를 줍니다(기기가 바쁠 때 7~8초 걸려 시간 초과로 실패했음).
it('화면 글자 파일에 소스의 한글·기호가 모두 들어 있다 (빠졌으면 bun run fonts)', { timeout: 30_000 }, () => {
  const output = execFileSync('node', ['scripts/build-fonts.mjs', '--check'], { encoding: 'utf8' })
  expect(output).toContain('OK')
})
