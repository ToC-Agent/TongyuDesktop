<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppSidebar from '@/components/AppSidebar.vue'
import AppHeader from '@/components/AppHeader.vue'
import CommandPalette from '@/components/CommandPalette.vue'
import { useAuthStore } from '@/stores/auth.store'
import { useAppStore } from '@/stores/app.store'
import { useTasksStore } from '@/stores/tasks.store'
import { useLibraryStore } from '@/stores/library.store'
import { useChatStore } from '@/stores/chat.store'
import { openTaskCreateWindow } from '@/windows/open'
import { ElMessage, ElMessageBox } from 'element-plus'
import LibraryHeaderActions from '@/views/library/HeaderActions.vue'
import LibrarySubnav from '@/views/library/LibrarySubnav.vue'
import AppTitleBar from '@/components/AppTitleBar.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const app = useAppStore()
const tasks = useTasksStore()
const library = useLibraryStore()
const chat = useChatStore()
const libraryNavCollapsed = ref(false)
const title = computed(() => {
  if (route.path === '/tasks' && typeof route.query.task === 'string' && tasks.selected?.task_id === route.query.task) return tasks.selected.instruction.split(/\r?\n/)[0].trim() || '任务详情'
  return String(route.meta.title ?? (route.path.replace('/', '') || '工作台'))
})
const breadcrumbs = computed(() => {
  if (route.path !== '/library') return undefined
  const section = route.query.view === 'artifacts' ? '本地产物' : route.query.view === 'recent' ? '最近资料' : '我的资料'
  const noteId = typeof route.query.note === 'string' ? route.query.note : ''
  const noteTitle = noteId && library.selected?.id === noteId ? library.selected.title : noteId
  return noteTitle ? ['资料库', section, noteTitle] : ['资料库', section]
})
const libraryDetail = computed(() => route.path === '/library' && typeof route.query.note === 'string' && Boolean(route.query.note))
const brainStatus = ref<'online' | 'offline' | 'checking'>('checking')
const sshStatus = ref<'idle' | 'connecting' | 'connected' | 'error' | 'blocked'>('idle')
const commandVisible = ref(false)
const taskRefreshing = ref(false)
const settingsChecking = ref(false)
const taskDetailId = computed(() => route.path === '/tasks' && typeof route.query.task === 'string' ? route.query.task : '')
const taskDetail = computed(() => taskDetailId.value && tasks.selected?.task_id === taskDetailId.value ? tasks.selected : null)
const taskStatusLabel = computed(() => ({ queued: '排队中', planning: '规划中', running: '执行中', pending: '等待中', in_progress: '执行中', paused: '已暂停', awaiting_input: '等待确认', interrupted: '已中断', succeeded: '已完成', failed: '失败', cancelled: '已取消' }[taskDetail.value?.status || ''] || taskDetail.value?.status || ''))
const taskIsActive = computed(() => Boolean(taskDetail.value && ['queued', 'planning', 'running', 'pending', 'in_progress'].includes(taskDetail.value.status)))
let statusTimer: ReturnType<typeof setInterval> | undefined

async function refreshRuntimeStatus() {
  try {
    await auth.checkHealth()
    brainStatus.value = 'online'
  } catch {
    brainStatus.value = 'offline'
  }
  try {
    const [tunnel, config] = await Promise.all([window.tongyuDesktop.tunnelStatus(), window.tongyuDesktop.getConfig()])
    sshStatus.value = config.tunnelBlocked ? 'blocked' : tunnel.status
  } catch {
    sshStatus.value = 'error'
  }
}

async function logout() {
  await auth.logout()
  app.clearLocalContext()
  await router.replace('/login')
}
async function onAuthExpired() {
  await auth.logout(false)
  app.clearLocalContext()
  if (router.currentRoute.value.path !== '/login') await router.replace({ path: '/login', query: { reason: 'expired' } })
}
function onKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); commandVisible.value = true }
}
async function cancelTask() { if (!taskDetail.value) return; try { await ElMessageBox.confirm('确定取消当前任务吗？', '取消任务', { type: 'warning' }); await tasks.cancel(taskDetail.value.task_id); ElMessage.success('任务取消请求已发送。') } catch (cause) { if (cause !== 'cancel' && cause !== 'close') ElMessage.error(cause instanceof Error ? cause.message : '取消任务失败。') } }
async function pauseTask() { if (!taskDetail.value) return; try { await tasks.pause(taskDetail.value.task_id); ElMessage.success('任务已暂停。') } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '暂停失败。') } }
async function resumeTask() { if (!taskDetail.value) return; try { await tasks.resume(taskDetail.value.task_id); ElMessage.success('任务已继续。') } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '继续任务失败。') } }
async function removeTask() { if (!taskDetail.value) return; try { await ElMessageBox.confirm('删除后无法恢复任务记录。', '删除任务', { type: 'warning' }); await tasks.remove(taskDetail.value.task_id); await router.replace('/tasks'); ElMessage.success('任务记录已删除。') } catch (cause) { if (cause !== 'cancel' && cause !== 'close') ElMessage.error(cause instanceof Error ? cause.message : '删除任务失败。') } }
async function exportTaskTraces() { if (!taskDetail.value) return; try { await tasks.exportTraces(taskDetail.value.task_id); ElMessage.success('执行轨迹已导出。') } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '轨迹导出失败。') } }
async function refreshTask() { if (!taskDetail.value) return; taskRefreshing.value = true; try { await tasks.refreshSelected() } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '任务活动刷新失败。') } finally { taskRefreshing.value = false } }
async function refreshSettingsConnection() { settingsChecking.value = true; try { await auth.checkHealth(); ElMessage.success('Brain 服务连接正常。') } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : 'Brain 服务不可用。') } finally { settingsChecking.value = false } }
async function openTaskCreate() {
  try { await openTaskCreateWindow() } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '新建任务窗口打开失败。') }
}
function dispatchChatHeaderAction(action: 'context' | 'export') {
  window.dispatchEvent(new CustomEvent('tongyu:chat-header-action', { detail: action }))
}
onMounted(() => {
  window.addEventListener('tongyu:auth-expired', onAuthExpired)
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('tongyu:open-command-palette', openCommandPalette)
  void refreshRuntimeStatus()
  statusTimer = setInterval(() => { void refreshRuntimeStatus() }, 15000)
})
onUnmounted(() => {
  window.removeEventListener('tongyu:auth-expired', onAuthExpired)
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('tongyu:open-command-palette', openCommandPalette)
  if (statusTimer) clearInterval(statusTimer)
})
function openCommandPalette() { commandVisible.value = true }
</script>

<template>
  <div class="desktop-shell">
    <AppTitleBar />
    <div class="app-shell">
      <AppSidebar :active-path="route.path" :brain-status="brainStatus" :ssh-status="sshStatus" @logout="logout" />
      <section class="app-main" :class="{ 'has-library-frame': route.path === '/library' }">
      <div v-if="route.path === '/library'" class="library-frame" :class="{ 'is-library-nav-collapsed': libraryNavCollapsed }">
        <LibrarySubnav />
        <section class="library-main-pane">
          <AppHeader :title="title" :breadcrumbs="breadcrumbs">
            <template #context-leading>
              <el-tooltip :content="libraryNavCollapsed ? '展开资料库菜单' : '收起资料库菜单'" placement="bottom">
                <button type="button" class="library-nav-toggle" :aria-label="libraryNavCollapsed ? '展开资料库菜单' : '收起资料库菜单'" :aria-expanded="!libraryNavCollapsed" @click="libraryNavCollapsed = !libraryNavCollapsed"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M9 5v14" /></svg></button>
              </el-tooltip>
            </template>
            <template #actions><LibraryHeaderActions :detail="libraryDetail" /></template>
          </AppHeader>
          <main class="app-content"><router-view /></main>
        </section>
      </div>
      <template v-else>
        <AppHeader v-if="route.path !== '/home'" :title="title" :status="taskDetail ? taskStatusLabel : undefined">
          <template #actions>
            <template v-if="taskDetail">
              <el-button text @click="exportTaskTraces">导出轨迹</el-button>
              <el-tooltip content="刷新任务详情" placement="bottom">
                <el-button class="header-icon-button" :loading="taskRefreshing" aria-label="刷新任务详情" @click="refreshTask"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.34 5.66M20 4v7h-7" /></svg></el-button>
              </el-tooltip>
              <el-button v-if="taskIsActive" plain @click="pauseTask">暂停</el-button>
              <el-button v-if="taskIsActive" type="danger" plain @click="cancelTask">取消任务</el-button>
              <el-button v-else type="danger" text @click="removeTask">删除记录</el-button>
              <el-button v-if="['paused', 'interrupted'].includes(taskDetail.status)" type="primary" @click="resumeTask">继续</el-button>
            </template>
            <template v-else-if="route.path === '/chat'">
              <el-button v-if="chat.activeSessionId" text @click="dispatchChatHeaderAction('context')">上下文</el-button>
              <el-button v-if="chat.activeSessionId" text @click="dispatchChatHeaderAction('export')">导出</el-button>
            </template>
            <el-button v-else-if="route.path === '/experts' && route.query.view !== 'my' && !['skills', 'connectors'].includes(String(route.query.tab))" @click="router.replace({ path: '/experts', query: { view: 'my' } })">我的专家</el-button>
            <el-button v-else-if="route.path === '/tasks'" type="primary" @click="openTaskCreate">新建任务</el-button>
            <el-button v-else-if="route.path === '/settings'" :loading="settingsChecking" @click="refreshSettingsConnection">重新检查连接</el-button>
          </template>
        </AppHeader>
        <main class="app-content" :class="{ 'is-chat-content': route.path === '/chat' }"><router-view /></main>
      </template>
      </section>
      <CommandPalette v-model="commandVisible" />
    </div>
  </div>
</template>
