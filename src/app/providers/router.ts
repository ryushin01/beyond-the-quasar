import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

import { ROUTES } from '@/shared/config'

// 주소와 화면을 잇는 표입니다.
// component: () => import(…) 는 "그 화면에 처음 갈 때 코드를 내려받는다"는 뜻입니다(지연 로딩). 첫 화면이 가벼워집니다.
// meta: 화면에 딸린 정보. title·description은 번역 키이고, console은 "화면 높이에 꽉 찬 콘솔 화면"이라는 표시입니다(타입은 shims.d.ts).
const routes: RouteRecordRaw[] = [
  {
    path: ROUTES.home,
    name: 'home',
    component: () => import('@/pages/home'),
    meta: { title: 'titles.home', description: 'descriptions.home' },
  },
  {
    path: ROUTES.control,
    name: 'control',
    component: () => import('@/pages/control'),
    meta: { title: 'titles.control', description: 'descriptions.control', console: true },
  },
  {
    path: ROUTES.catalog,
    name: 'catalog',
    component: () => import('@/pages/catalog'),
    meta: { title: 'titles.catalog', description: 'descriptions.catalog' },
  },
  {
    path: ROUTES.observatory,
    name: 'observatory',
    component: () => import('@/pages/observatory'),
    meta: { title: 'titles.observatory', description: 'descriptions.observatory' },
  },
  {
    path: ROUTES.earth,
    name: 'earth',
    component: () => import('@/pages/earth'),
    meta: { title: 'titles.earth', description: 'descriptions.earth' },
  },
  {
    path: ROUTES.event,
    name: 'event',
    component: () => import('@/pages/event'),
    meta: { title: 'titles.event', description: 'descriptions.event' },
  },
  // 위 어느 것에도 맞지 않는 모든 주소 → 404 화면
  {
    // 커밋 은하수. 머리글 메뉴에는 넣지 않고 홈의 시스템 목록·검색 팔레트·바닥글에서 들어옵니다.
    path: ROUTES.galaxy,
    name: 'galaxy',
    component: () => import('@/pages/galaxy'),
    meta: { title: 'titles.galaxy', description: 'descriptions.galaxy' },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/pages/not-found'),
    meta: { title: 'titles.notFound', description: 'descriptions.notFound' },
  },
]

// 새 화면이 그려진 뒤 옮겨 갈 스크롤 위치(뒤로 가기일 때의 이전 위치)
let restoreTop = 0

// 기억해 둔 위치를 꺼내고 0으로 되돌립니다("꺼내 쓰면 사라지는" 값). App.vue가 화면 전환 중에 부릅니다.
export const consumeRestoreTop = (): number => {
  const top = restoreTop
  restoreTop = 0
  return top
}

export const router = createRouter({
  // createWebHistory: /control처럼 깔끔한 주소를 씁니다(#을 쓰지 않음).
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  // 스크롤 위치를 정하는 규칙입니다. 화면이 바뀔 때는 전환 셔터가 덮인 "뒤에" App.vue가 직접 스크롤하므로,
  // 여기서는 위치만 기억해 두고 false(아무것도 하지 않음)를 돌려줍니다.
  scrollBehavior: (to, from, savedPosition) => {
    // 같은 화면 안의 이동(쿼리만 바뀜)은 전환이 없으므로 브라우저가 기억한 위치를 바로 복원합니다.
    if (to.path === from.path) return savedPosition ?? false
    // savedPosition은 뒤로·앞으로 가기일 때만 있습니다. 없으면 맨 위(0)
    restoreTop = savedPosition?.top ?? 0
    return false
  },
})
