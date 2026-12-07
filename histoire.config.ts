import { HstVue } from '@histoire/plugin-vue'
import { defineConfig } from 'histoire'

// Histoire(컴포넌트 문서) 설정입니다. *.story.vue 파일을 모아 컴포넌트를 하나씩 띄워 볼 수 있는 사이트를 만듭니다.
export default defineConfig({
  plugins: [HstVue()],
  // 스토리마다 앱과 같은 플러그인·스타일을 붙이는 준비 파일
  setupFile: './src/app/histoire.setup.ts',
  storyMatch: ['src/**/*.story.vue'],
  theme: { title: 'Beyond the Quasar', defaultColorScheme: 'dark' },
  // 앱과 함께 /histoire/ 아래에 배포합니다. 정적 호스팅에서 새로 고침해도 찾을 수 있게 해시(#) 주소를 씁니다.
  routerMode: 'hash',
  // 배포 경로. 빌드할 때 HISTOIRE_BASE=/histoire/를 넘깁니다.
  vite: { base: process.env.HISTOIRE_BASE ?? '/' },
  // 왼쪽 목록을 FSD 층별로 묶습니다.
  tree: {
    groups: [
      { title: 'shared', include: (f) => f.path.includes('/shared/') },
      { title: 'entities', include: (f) => f.path.includes('/entities/') },
      { title: 'features', include: (f) => f.path.includes('/features/') },
      { title: 'widgets', include: (f) => f.path.includes('/widgets/') },
      { title: 'pages', include: (f) => f.path.includes('/pages/') },
    ],
  },
})
