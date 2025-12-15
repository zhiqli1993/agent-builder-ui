import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/dashboard'
  },
  {
    path: '/dashboard',
    name: 'Dashboard',
    component: () => import('@/views/Dashboard.vue'),
    meta: { title: '工作台' }
  },
  {
    path: '/llm',
    name: 'LLM',
    component: () => import('@/views/llm/LLMList.vue'),
    meta: { title: 'LLM管理' }
  },
  {
    path: '/nodes',
    name: 'Nodes',
    component: () => import('@/views/nodes/NodeList.vue'),
    meta: { title: 'Node管理' }
  },
  {
    path: '/agents',
    name: 'Agents',
    component: () => import('@/views/agents/AgentList.vue'),
    meta: { title: 'Agent管理' }
  },
  {
    path: '/agents/:id/edit',
    name: 'AgentEdit',
    component: () => import('@/views/agents/AgentEditor.vue'),
    meta: { title: 'Agent编辑器' }
  },
  {
    path: '/tasks',
    name: 'Tasks',
    component: () => import('@/views/tasks/TaskList.vue'),
    meta: { title: '任务管理' }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to, _from, next) => {
  document.title = `${to.meta.title || 'Agent Builder'} - Agent Builder`
  next()
})

export default router


