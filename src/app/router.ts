import { createRouter, createWebHashHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/login', component: () => import('@/views/login/Main.vue'), meta: { public: true } },
    { path: '/windows/model-config', component: () => import('@/windows/ModelConfigWindow.vue'), meta: { desktopWindow: true, title: '配置自定义模型' } },
    { path: '/windows/task-create', component: () => import('@/windows/TaskCreateWindow.vue'), meta: { desktopWindow: true, title: '新建任务' } },
    {
      path: '/', component: () => import('@/app/AppShell.vue'),
      children: [
        { path: '', redirect: '/home' },
        { path: 'home', component: () => import('@/views/home/Main.vue'), meta: { title: '新建对话' } },
        { path: 'discover', component: () => import('@/views/discover/Main.vue'), meta: { title: '发现' } },
        { path: 'workbench', redirect: '/tasks' },
        { path: 'chat', component: () => import('@/views/chat/Main.vue'), meta: { title: '助理' } },
        { path: 'tasks', component: () => import('@/views/tasks/Main.vue'), meta: { title: '定时任务' } },
        { path: 'library', component: () => import('@/views/library/Main.vue'), meta: { title: '资料库' } },
        { path: 'experts', component: () => import('@/views/experts/Main.vue'), meta: { title: '专家 · 技能 · 连接器' } },
        { path: 'settings', component: () => import('@/views/settings/Main.vue'), meta: { title: '设置' } },
      ],
    },
  ],
})

router.beforeEach((to) => {
  if (to.meta.desktopWindow) return true
  const auth = useAuthStore()
  if (to.meta.public) return auth.isAuthenticated ? '/home' : true
  return auth.isAuthenticated ? true : '/login'
})

router.onError((error, to) => {
  console.error('[tongyu-router-error]', to.fullPath, error)
})

export default router
