import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { cancelTask, createTask, deleteTask, getTask, listTasks } from '@/api/tasks'
import { brainClient } from '@/api/client'
import type { TaskDetail, TaskSummary, TraceEvent } from '@/api/types'

export const useTasksStore = defineStore('tasks', () => {
  const items = ref<TaskSummary[]>([])
  const selected = ref<TaskDetail | null>(null)
  const traces = ref<TraceEvent[]>([])
  const context = ref<Record<string, unknown> | null>(null)
  const loading = ref(false)
  const error = ref('')
  const hasActive = computed(() => items.value.some(item => ['queued', 'planning', 'running', 'pending', 'in_progress'].includes(item.status)))
  const selectedActive = computed(() => Boolean(selected.value && ['queued', 'planning', 'running', 'pending', 'in_progress'].includes(selected.value.status)))
  async function load() { loading.value = true; error.value = ''; try { items.value = (await listTasks()).items } catch (cause) { error.value = cause instanceof Error ? cause.message : '任务列表加载失败。' } finally { loading.value = false } }
  async function open(id: string) { try { const [detail, trace, taskContext] = await Promise.all([getTask(id), brainClient.traces(id), brainClient.taskContext(id).catch(() => null)]); selected.value = detail; traces.value = trace.items; context.value = taskContext } catch (cause) { error.value = cause instanceof Error ? cause.message : '任务详情加载失败。' } }
  function clearSelected() { selected.value = null; traces.value = []; context.value = null }
  async function refreshSelected() { if (!selected.value) return; const id = selected.value.task_id; const [detail, activity] = await Promise.all([getTask(id), brainClient.taskActivity(id, traces.value.at(-1)?.id || 0)]); selected.value = detail; const seen = new Set(traces.value.map(item => item.id)); traces.value.push(...activity.items.filter(item => !seen.has(item.id))) }
  async function create(instruction: string) { const result = await createTask(instruction); await load(); await open(result.task_id) }
  async function createAdvanced(body: { instruction: string; employee_id?: string; skill_id?: string; team_id?: string; library_query?: string }) { const result = await brainClient.createJob(body); await load(); await open(result.task_id) }
  async function cancel(id: string) { await cancelTask(id); await load(); await open(id) }
  async function pause(id: string) { await brainClient.pauseTask(id); await load(); await open(id) }
  async function resume(id: string, answer?: string) { await brainClient.resumeTask(id, answer); await load(); await open(id) }
  async function remove(id: string) { await deleteTask(id); selected.value = null; await load() }
  async function exportTraces(id: string) { const content = await brainClient.exportTraces(id); const url = URL.createObjectURL(new Blob([content], { type: 'application/x-ndjson;charset=utf-8' })); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `tongyu-task-${id.slice(0, 12)}-traces.jsonl`; anchor.click(); URL.revokeObjectURL(url) }
  return { items, selected, traces, context, loading, error, hasActive, selectedActive, load, open, clearSelected, refreshSelected, create, createAdvanced, cancel, pause, resume, remove, exportTraces }
})
