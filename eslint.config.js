// ESLint 설정입니다. 코드 검사는 oxlint(빠른 린터)가 맡고,
// ESLint는 oxlint가 보지 못하는 Vue 템플릿의 접근성만 검사합니다.

import tsParser from '@typescript-eslint/parser'
import prettier from 'eslint-config-prettier'
import pluginVue from 'eslint-plugin-vue'
import vueA11y from 'eslint-plugin-vuejs-accessibility'

export default [
  // 검사하지 않을 폴더
  { ignores: ['dist/**', '.histoire/**', 'node_modules/**'] },
  // 템플릿 안의 <!-- eslint-disable --> 주석을 읽게 하는 기본 설정만 씁니다(규칙은 켜지 않음).
  // 템플릿 안의 <!-- eslint-disable --> 주석을 읽게 하는 기본 설정만 씁니다(규칙은 켜지 않음).
  ...pluginVue.configs['flat/base'],
  // Vue 템플릿 접근성 권장 규칙
  ...vueA11y.configs['flat/recommended'],
  {
    // Vue 파일의 <script lang="ts">를 읽을 수 있게 TypeScript 파서를 잇습니다.
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tsParser } },
    rules: {
      // label은 for로 잇거나 입력란을 감싸면 됩니다. 둘 다 요구하지 않습니다.
      'vuejs-accessibility/label-has-for': ['error', { required: { some: ['nesting', 'id'] } }],
      // ScrambleText는 글자를 그대로 그리는 부품이라, 링크 안에 이것만 있어도 내용이 있는 것으로 봅니다.
      'vuejs-accessibility/anchor-has-content': ['error', { accessibleChildren: ['ScrambleText'] }],
    },
  },
  // 서식은 Prettier가 맡으므로 충돌하는 ESLint 규칙을 끕니다(맨 뒤에 둠).
  prettier,
]
