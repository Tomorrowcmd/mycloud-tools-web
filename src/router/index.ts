import { createRouter, createWebHistory } from 'vue-router'
import { getTool } from '@/core/registry'
import AppLayout from '@/components/layout/AppLayout.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      component: AppLayout,
      children: [
        { path: '', name: 'home', component: () => import('@/views/HomeView.vue') },
        {
          path: 'c/:categoryId',
          name: 'category',
          component: () => import('@/views/CategoryView.vue'),
        },
        {
          path: 't/:toolId',
          name: 'tool',
          component: () => import('@/views/ToolView.vue'),
        },
        {
          path: 'settings',
          name: 'settings',
          component: () => import('@/views/SettingsView.vue'),
        },
        { path: ':pathMatch(.*)*', name: 'not-found', component: () => import('@/views/NotFoundView.vue') },
      ],
    },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

router.afterEach((to) => {
  const base = '云工具集'
  if (to.name === 'tool') {
    const tool = getTool(String(to.params['toolId'] ?? ''))
    document.title = tool ? `${tool.name} · ${base}` : base
  } else if (to.name === 'settings') {
    document.title = `运行设置 · ${base}`
  } else {
    document.title = base
  }
})

export default router
