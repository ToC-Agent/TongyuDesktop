<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { brainClient } from '@/api/client'
import type { Capabilities } from '@/api/types'
import TaskForm from '@/views/tasks/Form.vue'

const capabilities = ref<Capabilities>({ experts: [], teams: [], skills: [], connectors: [] })
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const dirty = ref(false)
const initializing = ref(true)

async function load() {
  try {
    const context = await window.tongyuDesktop.getDesktopWindowContext()
    if (!context?.authToken || context.type !== 'task-create') throw new Error('登录会话不可用，请关闭窗口并重新登录。')
    brainClient.setToken(context.authToken)
    capabilities.value = await brainClient.capabilities()
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '任务能力加载失败。'
  } finally {
    loading.value = false
    initializing.value = false
  }
}
function markDirty() { dirty.value = true }
async function submit(body: { instruction: string; employee_id?: string; team_id?: string; skill_id?: string; library_query?: string }) {
  saving.value = true
  try {
    await brainClient.createJob(body)
    dirty.value = false
    await window.tongyuDesktop.setDesktopWindowDirty(false)
    await window.tongyuDesktop.notifyDesktopWindowParent({ type: 'task-created' })
    await window.tongyuDesktop.closeDesktopWindow()
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '任务提交失败。')
  } finally { saving.value = false }
}
function cancel() { void window.tongyuDesktop.closeDesktopWindow() }
watch(dirty, value => { if (!initializing.value) void window.tongyuDesktop.setDesktopWindowDirty(value) })
onMounted(() => { void load() })
</script>

<template>
  <main class="desktop-tool-window">
    <header class="desktop-tool-header"><div><span class="eyebrow">NEW TASK</span><h1>新建任务</h1><p>描述任务目标并提交给 Brain 执行。</p></div></header>
    <div class="desktop-tool-content"><el-alert v-if="error" :title="error" type="error" show-icon /><el-skeleton v-else-if="loading" :rows="8" animated /><TaskForm v-else :saving="saving" :experts="capabilities.experts" :teams="capabilities.teams" :skills="capabilities.skills" @save="submit" @cancel="cancel" @dirty="markDirty" /></div>
  </main>
</template>
