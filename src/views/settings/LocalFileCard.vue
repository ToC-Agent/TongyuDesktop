<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useAppStore } from '@/stores/app.store'
type Workspace = { id: string; name: string; root: string; createdAt: string }
const file = ref<{ path: string; approved: boolean } | null>(null); const content = ref(''); const busy = ref(false); const error = ref(''); const workspaces = ref<Workspace[]>([]); const workspaceId = ref('')
const app = useAppStore()
async function pick() { error.value = ''; content.value = ''; file.value = await window.tongyuDesktop.pickTextFile(); if (file.value) ElMessage.info('文件已选择，仅允许读取一次。') }
async function pickFromWorkspace() { if (!workspaceId.value) return; error.value = ''; content.value = ''; file.value = await window.tongyuDesktop.pickWorkspaceTextFile(workspaceId.value); if (file.value) ElMessage.info('工作区文件已选择，仅允许读取一次。') }
async function read() { if (!file.value) return; busy.value = true; error.value = ''; try { const path = file.value.path; content.value = (await window.tongyuDesktop.readApprovedTextFile(path)).content; app.setLocalAttachment({ name: path.split(/[\\/]/).pop() || '本地文本', kind: 'text', content: content.value }); file.value = null; ElMessage.success('文本读取完成，可在聊天页作为上下文发送。') } catch (cause) { error.value = cause instanceof Error ? cause.message : '文件读取失败。' } finally { busy.value = false } }
async function revoke() { if (file.value) await window.tongyuDesktop.revokeFile(file.value.path); file.value = null; content.value = '' }
async function loadWorkspaces() { workspaces.value = await window.tongyuDesktop.listWorkspaces(); if (!workspaces.value.some((item) => item.id === workspaceId.value)) workspaceId.value = '' }
onMounted(async () => { try { await loadWorkspaces(); window.addEventListener('tongyu:workspaces-changed', loadWorkspaces) } catch (cause) { error.value = cause instanceof Error ? cause.message : '工作区加载失败。' } })
onBeforeUnmount(() => window.removeEventListener('tongyu:workspaces-changed', loadWorkspaces))
</script>
<template><section class="settings-card local-file-card"><div class="settings-card-head"><div><span class="eyebrow">LOCAL WORKSPACE</span><h3>安全文本读取</h3></div><el-tag type="info">一次性授权</el-tag></div><p class="muted">仅支持已选择的 UTF-8 文本文件，单文件最大 64 KiB。不会扫描目录、执行命令或写入文件。</p><div v-if="workspaces.length" class="workspace-file-picker"><el-select v-model="workspaceId" placeholder="选择已登记工作区" clearable><el-option v-for="workspace in workspaces" :key="workspace.id" :label="workspace.name" :value="workspace.id" /></el-select><el-button :disabled="!workspaceId" @click="pickFromWorkspace">从工作区选择</el-button></div><div class="local-file-actions"><el-button @click="pick">选择文本文件</el-button><el-button type="primary" :disabled="!file" :loading="busy" @click="read">读取一次</el-button><el-button v-if="file" text type="danger" @click="revoke">撤销授权</el-button></div><p v-if="file" class="local-file-name">已选择：{{ file.path }}</p><el-alert v-if="error" :title="error" type="error" show-icon /><el-input v-if="content" v-model="content" class="local-file-output" type="textarea" :rows="8" readonly /></section></template>
