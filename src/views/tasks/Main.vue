<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useTasksStore } from '@/stores/tasks.store'
import TaskDetail from './Detail.vue'
import { formatDateTime } from '@/utils/format'

const store = useTasksStore()
const route = useRoute()
const detailTaskId = computed(() => typeof route.query.task === 'string' ? route.query.task : '')
const isDetail = computed(() => Boolean(detailTaskId.value))

const taskName = (id: string) => `任务 ${id.slice(0, 12)}`
const taskTitle = (task: { id: string; name?: string | null; title?: string | null; instruction?: string | null }) => task.name || task.title || task.instruction?.split(/\r?\n/)[0].trim() || taskName(task.id)
const statusLabel = (status: string) => ({ queued: '排队中', planning: '规划中', running: '执行中', pending: '等待中', in_progress: '执行中', succeeded: '已完成', failed: '失败', cancelled: '已取消' }[status] || status)
async function openRequestedTask(id: string) { if (!id) return; if (!store.items.length) await store.load(); if (store.items.some(item => item.id === id)) await store.open(id) }

let removeWindowListener: (() => void) | undefined
onMounted(async () => { try { await store.load(); if (detailTaskId.value) await openRequestedTask(detailTaskId.value); removeWindowListener = window.tongyuDesktop.onDesktopWindowEvent(payload => { if (typeof payload === 'object' && payload !== null && 'type' in payload && payload.type === 'task-created') void store.load() }) } catch (cause) { store.error = cause instanceof Error ? cause.message : '任务页面初始化失败。' } })
onUnmounted(() => { removeWindowListener?.() })
watch(detailTaskId, id => { if (id) { if (id !== store.selected?.task_id) void openRequestedTask(id) } else store.clearSelected() })
</script>

<template>
  <section class="tasks-page">
    <el-alert v-if="store.error" :title="store.error" type="error" show-icon closable @close="store.error = ''" />
    <template v-if="!isDetail"><div v-if="store.loading" class="task-card-grid"><el-skeleton v-for="index in 3" :key="index" class="task-card-skeleton" :rows="4" animated /></div><div v-else-if="store.items.length" class="task-card-grid"><button v-for="task in store.items" :key="task.id" type="button" class="task-card" @click="$router.push({ path: '/tasks', query: { task: task.id } })"><div class="task-card-head"><strong>{{ taskTitle(task) }}</strong><el-tag size="small" effect="plain" :type="task.status === 'failed' ? 'danger' : task.status === 'succeeded' ? 'success' : 'info'">{{ statusLabel(task.status) }}</el-tag></div><time :datetime="task.created_at">创建于 {{ formatDateTime(task.created_at) }}</time></button></div><el-empty v-else description="还没有任务" /></template>
    <div v-else class="task-detail-only"><TaskDetail :task="store.selected" :traces="store.traces" @resume="answer => { if (store.selected) void store.resume(store.selected.task_id, answer) }" /></div>
  </section>
</template>
