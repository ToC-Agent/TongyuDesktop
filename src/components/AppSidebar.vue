<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAppStore } from '@/stores/app.store'
import { useAuthStore } from '@/stores/auth.store'
import { useThemeStore } from '@/stores/theme.store'
import { listSessions } from '@/api/sessions'
import { listTasks } from '@/api/tasks'
import type { Session, TaskSummary } from '@/api/types'

const props = defineProps<{
  activePath: string
  brainStatus: 'online' | 'offline' | 'checking'
  sshStatus: 'idle' | 'connecting' | 'connected' | 'error' | 'blocked'
}>()
const emit = defineEmits<{ logout: [] }>()
const router = useRouter()
const route = useRoute()
const app = useAppStore()
const auth = useAuthStore()
const theme = useThemeStore()
const items = [
  { path: '/home', label: '新建对话', icon: 'M8 11h8M12 7v8M5 21l3.5-3H18a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 1 1.73V21Z' },
  { path: '/chat', label: '助理', badge: 'BETA', icon: 'M8 7h8a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3ZM9 12h.01M15 12h.01M9 16h6M12 7V4m-2-2h4' },
  { path: '/tasks', label: '定时任务', icon: 'M12 7v5l3 2m6-2a9 9 0 1 1-9-9 9 9 0 0 1 9 9Z' },
  { path: '/experts', label: '专家 · 技能 · 连接器', icon: 'M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-1a3 3 0 1 0 0-6m-7 9c-3.31 0-6 1.79-6 4v2h10v-2c0-2.21-1.69-4-4-4Zm7-1c3.31 0 6 1.79 6 4v2h-7' },
  { path: '/library', label: '资料库', icon: 'M5 4h5a2 2 0 0 1 2 2v14a3 3 0 0 0-3-3H5V4Zm14 0h-5a2 2 0 0 0-2 2v14a3 3 0 0 1 3-3h4V4Z' },
  { path: '/discover', label: '发现', icon: 'm14.8 9.2-1.6 4-4 1.6 1.6-4 4-1.6ZM21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z' },
]
const compact = computed(() => app.sidebarCollapsed)
const sessions = ref<Session[]>([])
const tasks = ref<TaskSummary[]>([])
const taskOnly = ref(false)
const refreshing = ref(false)
const identityButton = ref<HTMLButtonElement | null>(null)
const identityMenuWidth = ref(0)

type RecentItem = { id: string; kind: 'session' | 'task'; title: string; detail: string; timestamp: string }
const recentTimeFormatter = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

function formatRecentTime(timestamp: string) {
  const value = Date.parse(timestamp)
  return Number.isNaN(value) ? '--' : recentTimeFormatter.format(value)
}
const recentItems = computed<RecentItem[]>(() => {
  const taskItems = tasks.value.map(task => ({ id: task.id, kind: 'task' as const, title: task.name || task.title || task.instruction?.split(/\r?\n/)[0].trim() || `任务 ${task.id.slice(0, 12)}`, detail: task.status, timestamp: task.updated_at || task.created_at }))
  const sessionItems = taskOnly.value ? [] : sessions.value.map(session => ({ id: session.id, kind: 'session' as const, title: session.title || '未命名会话', detail: `${session.turns} 条消息`, timestamp: session.updated_at || session.created_at || '' }))
  return [...taskItems, ...sessionItems].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
})

async function refreshRecents() {
  refreshing.value = true
  try {
    const [sessionResult, taskResult] = await Promise.all([listSessions(), listTasks()])
    sessions.value = sessionResult.items
    tasks.value = taskResult.items
  } catch {
    sessions.value = []
    tasks.value = []
  } finally {
    refreshing.value = false
  }
}
function openRecent(item: RecentItem) {
  if (item.kind === 'task') void router.push({ path: '/tasks', query: { task: item.id } })
  else void router.push({ path: '/chat', query: { session: item.id } })
}
function isNavActive(path: string) {
  const isDetailRecord = (path === '/tasks' && route.query.task) || (path === '/chat' && route.query.session)
  return props.activePath.startsWith(path) && !isDetailRecord
}
function isRecentActive(item: RecentItem) { return item.kind === 'task' ? route.path === '/tasks' && route.query.task === item.id : route.path === '/chat' && route.query.session === item.id }
function handleUserCommand(command: string) {
  if (command === 'settings') void router.push('/settings')
  if (command === 'theme') theme.apply(theme.isDark ? 'default' : 'dark')
  if (command === 'logout') emit('logout')
}
function syncIdentityMenuWidth(visible: boolean) {
  if (visible) identityMenuWidth.value = identityButton.value?.getBoundingClientRect().width || 0
}
let removeWindowListener: (() => void) | undefined
onMounted(() => {
  void refreshRecents()
  removeWindowListener = window.tongyuDesktop.onDesktopWindowEvent(payload => {
    if (typeof payload === 'object' && payload !== null && 'type' in payload && payload.type === 'task-created') void refreshRecents()
  })
})
onUnmounted(() => { removeWindowListener?.() })
</script>

<template>
  <aside class="app-sidebar" :class="{ 'is-compact': compact }">
    <div class="brand-mark">
      <button v-if="!compact" class="brand-home" type="button" aria-label="返回首页" @click="router.push('/home')"><span class="brand-copy"><strong>Tongyu</strong><small>v0.1.0</small></span></button>
    </div>
    <nav class="sidebar-nav" aria-label="主要功能">
      <button v-for="item in items" :key="item.path" class="nav-item" :class="{ active: isNavActive(item.path) }" @click="router.push(item.path)">
        <span class="nav-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="item.icon" /></svg></span><span v-if="!compact" class="nav-label">{{ item.label }}</span><span v-if="!compact && item.badge" class="nav-badge">{{ item.badge }}</span>
      </button>
    </nav>
    <section v-if="!compact" class="sidebar-recents" aria-label="最近记录">
      <div class="sidebar-section-title"><span>最近</span><div class="recent-actions">
        <el-tooltip content="刷新最近记录" placement="top"><button type="button" class="recent-action" :class="{ 'is-loading': refreshing }" aria-label="刷新最近记录" @click="refreshRecents"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.34 5.66M20 4v7h-7" /></svg></button></el-tooltip>
        <el-tooltip :content="taskOnly ? '显示聊天和任务记录' : '仅显示任务记录'" placement="top"><button type="button" class="recent-action" :class="{ active: taskOnly }" :aria-pressed="taskOnly" :aria-label="taskOnly ? '显示全部记录' : '仅显示任务记录'" @click="taskOnly = !taskOnly"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6.5 7.2V19l-3 1v-7.8L4 5Z" /></svg></button></el-tooltip>
      </div></div>
      <div class="recent-list">
        <button v-for="item in recentItems" :key="`${item.kind}-${item.id}`" type="button" class="recent-session" :class="{ active: isRecentActive(item) }" @click="openRecent(item)">
          <el-tooltip :content="item.title" placement="right" :show-after="400"><strong class="recent-title">{{ item.title }}</strong></el-tooltip><time class="recent-time" :datetime="item.timestamp">{{ formatRecentTime(item.timestamp) }}</time>
        </button>
        <p v-if="!recentItems.length && !refreshing" class="recent-empty">暂无最近记录</p>
      </div>
    </section>
    <div class="sidebar-bottom">
      <button v-if="!compact" class="runtime-status" type="button" aria-label="服务连接状态，点击打开设置" @click="router.push('/settings')">
        <span class="runtime-status-item"><i class="runtime-dot" :class="`is-${brainStatus}`" />Brain {{ brainStatus === 'online' ? '在线' : brainStatus === 'checking' ? '检查中' : '离线' }}</span>
        <span class="runtime-status-item"><i class="runtime-dot" :class="`is-${sshStatus}`" />SSH {{ sshStatus === 'connected' ? '已连接' : sshStatus === 'blocked' ? '已阻断' : sshStatus === 'connecting' ? '连接中' : sshStatus === 'error' ? '异常' : '未连接' }}</span>
      </button>
      <div class="sidebar-foot-row">
        <el-dropdown class="identity-menu" trigger="click" placement="top-start" @command="handleUserCommand" @visible-change="syncIdentityMenuWidth">
          <button ref="identityButton" class="identity-button" type="button"><span class="identity-avatar">{{ auth.identity?.username?.slice(0,1).toUpperCase() || 'T' }}</span><span v-if="!compact" class="identity-copy"><strong>{{ auth.identity?.username || '未登录' }}</strong><small>个人工作区</small></span></button>
          <template #dropdown><el-dropdown-menu :style="identityMenuWidth ? { minWidth: `${identityMenuWidth}px` } : undefined"><el-dropdown-item command="settings">设置</el-dropdown-item><el-dropdown-item command="theme">主题<span class="menu-value"><span :class="{ active: !theme.isDark }">浅色</span><span aria-hidden="true">/</span><span :class="{ active: theme.isDark }">深色</span></span></el-dropdown-item><el-dropdown-item divided command="logout">退出</el-dropdown-item></el-dropdown-menu></template>
        </el-dropdown>
      </div>
    </div>
  </aside>
</template>
