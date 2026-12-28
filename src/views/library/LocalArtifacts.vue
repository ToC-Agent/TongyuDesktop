<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { brainClient } from '@/api/client'
const emit = defineEmits<{ imported: [] }>()
type DesktopWorkspace = { id: string; name: string; root: string; createdAt: string }
type PickedFile = { path: string; approved: boolean; kind: 'text' | 'document' }
const workspaces = ref<DesktopWorkspace[]>([]); const workspaceId = ref(''); const picked = ref<PickedFile | null>(null); const preview = ref(''); const busy = ref(false); const loading = ref(false)
async function loadWorkspaces() { workspaces.value = await window.tongyuDesktop.listWorkspaces(); if (!workspaces.value.some(item => item.id === workspaceId.value)) workspaceId.value = workspaces.value[0]?.id || '' }
async function uploadFile() { if (!workspaceId.value) return ElMessage.info('请先配置或选择一个工作区。'); picked.value = await window.tongyuDesktop.pickWorkspaceAttachmentFile(workspaceId.value); preview.value = '' }
async function readFile() { if (!picked.value) return; busy.value = true; try { preview.value = picked.value.kind === 'text' ? (await window.tongyuDesktop.readApprovedTextFile(picked.value.path)).content : (await window.tongyuDesktop.parseWorkspaceDocument(picked.value.path)).content; ElMessage.success(picked.value.kind === 'text' ? '文本已读取。' : '文档已解析。') } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '文件处理失败。') } finally { busy.value = false } }
async function importNote() { if (!picked.value || !preview.value.trim()) return ElMessage.info('请先读取或解析文件。'); loading.value = true; try { await brainClient.createNote(picked.value.path.split(/[\\/]/).pop() || '本地产物', preview.value); emit('imported'); ElMessage.success('已导入资料库。') } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '导入资料库失败。') } finally { loading.value = false } }
async function revoke() { if (!picked.value) return; if (picked.value.kind === 'document') await window.tongyuDesktop.revokeWorkspaceDocument(picked.value.path); else await window.tongyuDesktop.revokeFile(picked.value.path); picked.value = null; preview.value = '' }
onMounted(() => { void loadWorkspaces().catch(cause => ElMessage.error(cause instanceof Error ? cause.message : '工作区加载失败。')) })
</script>
<template>
  <section class="artifact-panel"><div class="artifact-toolbar"><el-select v-model="workspaceId" placeholder="选择工作区"><el-option v-for="item in workspaces" :key="item.id" :label="item.name" :value="item.id" /></el-select><el-button :disabled="!workspaceId" @click="uploadFile">上传文件</el-button></div><div v-if="picked" class="artifact-file"><span>{{ picked.path }}</span><div class="artifact-actions"><el-button size="small" @click="readFile">读取文件</el-button><el-button size="small" type="primary" :disabled="!preview.trim()" :loading="loading" @click="importNote">导入资料库</el-button><el-button size="small" text @click="revoke">撤销授权</el-button></div></div><el-skeleton v-if="busy" :rows="8" animated /><pre v-else-if="preview" class="artifact-preview">{{ preview }}</pre><el-empty v-else description="选择工作区文件后，可预览并导入资料库" /></section>
</template>
