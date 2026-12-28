<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useAppStore } from '@/stores/app.store'

type Workspace = { id: string; name: string; root: string; createdAt: string }
const workspaces = ref<Workspace[]>([])
const workspaceId = ref('')
const file = ref<{ path: string; approved: boolean } | null>(null)
const result = ref<{ kind: string; content: string } | null>(null)
const busy = ref(false)
const error = ref('')
const app = useAppStore()

async function loadWorkspaces() {
  workspaces.value = await window.tongyuDesktop.listWorkspaces()
  if (!workspaces.value.some(item => item.id === workspaceId.value)) workspaceId.value = ''
}
async function pick() {
  if (!workspaceId.value) return
  error.value = ''; result.value = null
  try {
    file.value = await window.tongyuDesktop.pickWorkspaceDocument(workspaceId.value)
    if (file.value) ElMessage.info('文档已选择，仅允许解析一次。')
  } catch (cause) { error.value = cause instanceof Error ? cause.message : '选择文档失败。' }
}
async function parseDocument() {
  if (!file.value) return
  busy.value = true; error.value = ''
  try { const path = file.value.path; result.value = await window.tongyuDesktop.parseWorkspaceDocument(path); app.setLocalAttachment({ name: path.split(/[\\/]/).pop() || '本地文档', kind: result.value.kind, content: result.value.content }); file.value = null; ElMessage.success('文档解析完成，可在聊天页作为上下文发送。') }
  catch (cause) { error.value = cause instanceof Error ? cause.message : '文档解析失败。' }
  finally { busy.value = false }
}
async function revoke() {
  if (file.value) await window.tongyuDesktop.revokeWorkspaceDocument(file.value.path)
  file.value = null; result.value = null
}
onMounted(async () => { try { await loadWorkspaces(); window.addEventListener('tongyu:workspaces-changed', loadWorkspaces) } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '工作区加载失败。') } })
onBeforeUnmount(() => window.removeEventListener('tongyu:workspaces-changed', loadWorkspaces))
</script>

<template>
  <section class="settings-card document-card">
    <div class="settings-card-head"><div><span class="eyebrow">DOCUMENT PARSER</span><h3>文档解析</h3></div><el-tag type="info">一次性授权</el-tag></div>
    <p class="muted">支持 DOCX、XLSX、PDF 文本提取，仅处理已登记工作区内由你选择的单个文件。</p>
    <div class="document-actions"><el-select v-model="workspaceId" placeholder="选择已登记工作区" clearable><el-option v-for="workspace in workspaces" :key="workspace.id" :label="workspace.name" :value="workspace.id" /></el-select><el-button :disabled="!workspaceId" @click="pick">选择文档</el-button><el-button type="primary" :disabled="!file" :loading="busy" @click="parseDocument">解析一次</el-button><el-button v-if="file" text type="danger" @click="revoke">撤销授权</el-button></div>
    <p v-if="!workspaces.length" class="muted document-note">请先登记一个本地工作区。</p>
    <p v-if="file" class="local-file-name">已选择：{{ file.path }}</p>
    <el-alert v-if="error" :title="error" type="error" show-icon />
    <div v-if="result" class="document-result"><div class="document-result-head"><strong>{{ result.kind.toUpperCase() }} 解析结果</strong><el-button text @click="result = null">清除</el-button></div><el-input v-model="result.content" type="textarea" :rows="10" readonly /></div>
  </section>
</template>
