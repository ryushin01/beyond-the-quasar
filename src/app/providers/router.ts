import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

import { ROUTES } from '@/shared/config'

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
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/pages/not-found'),
    meta: { title: 'titles.notFound', description: 'descriptions.notFound' },
  },
]

let restoreTop = 0

/** 새 화면이 그려진 뒤 옮겨 갈 스크롤 위치 */
export const consumeRestoreTop = (): number => {
  const top = restoreTop
  restoreTop = 0
  return top
}

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  // 스크롤은 화면 전환 막이 덮인 뒤 App.vue에서 처리합니다. 뒤로 가기면 이전 위치를 기억해 둡니다.
  scrollBehavior: (to, from, savedPosition) => {
    // 같은 화면 안의 이동은 전환이 없으므로 브라우저 위치를 바로 복원합니다.
    if (to.path === from.path) return savedPosition ?? false
    restoreTop = savedPosition?.top ?? 0
    return false
  },
})
