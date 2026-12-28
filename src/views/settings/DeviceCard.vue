<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { brainClient } from '@/api/client'
import type { Device } from '@/api/types'
type DeviceWorkspace = { id: string; name: string; root: string; createdAt: string }
const items = ref<Device[]>([]); const name = ref('Tongyu Desktop'); const busy = ref(false); const issuedToken = ref(''); const registered = ref<{ deviceId: string; deviceToken: string; wsPath: string } | null>(null); const connection = ref('idle'); const workspaces = ref<DeviceWorkspace[]>([]); const workspaceId = ref(''); const readPath = ref(''); const dispatchBusy = ref(false); const readBusy = ref(false); const dispatchOutput = ref(''); const readOutput = ref(''); let statusTimer: ReturnType<typeof setInterval> | undefined
async function load() { try { items.value = (await brainClient.devices()).items } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '设备列表加载失败。') } }
async function add() { if (!name.value.trim()) return; busy.value = true; try { const device = await brainClient.registerDevice(name.value.trim()); issuedToken.value = device.device_token; registered.value = { deviceId: device.device_id, deviceToken: device.device_token, wsPath: device.ws_path }; await load(); ElMessage.success('设备已注册。') } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '设备注册失败。') } finally { busy.value = false } }
async function copyToken() { if (!issuedToken.value) return; try { await navigator.clipboard.writeText(issuedToken.value); ElMessage.success('设备 Token 已复制。') } catch { ElMessage.error('无法访问剪贴板，请手动复制 Token。') } }
async function refreshConnection() { if (!registered.value) return; try { connection.value = (await window.tongyuDesktop.deviceStatus(registered.value.deviceId)).status } catch { connection.value = 'error' } }
function startStatusPolling() { if (statusTimer) clearInterval(statusTimer); void refreshConnection(); statusTimer = setInterval(() => void refreshConnection(), 1500) }
async function connect() { if (!registered.value) return; try { await window.tongyuDesktop.connectDevice(registered.value); connection.value = 'connecting'; startStatusPolling(); ElMessage.success('正在连接本机设备执行器。') } catch (cause) { connection.value = 'error'; ElMessage.error(cause instanceof Error ? cause.message : '设备连接失败。') } }
async function disconnect() { if (!registered.value) return; await window.tongyuDesktop.disconnectDevice(registered.value.deviceId); await refreshConnection(); ElMessage.success('设备执行器已断开。') }
async function loadWorkspaces() { workspaces.value = await window.tongyuDesktop.listWorkspaces(); if (!workspaces.value.some(item => item.id === workspaceId.value)) workspaceId.value = workspaces.value[0]?.id || '' }
async function dispatchWorkspaceList() {
  if (!registered.value || !workspaceId.value) return ElMessage.info('请先选择一个本地工作区。')
  dispatchBusy.value = true; dispatchOutput.value = ''
  try {
    const result = await brainClient.dispatchDevice(registered.value.deviceId, { tool: 'workspace.list', workspace_id: workspaceId.value, path: '.' })
    dispatchOutput.value = result.ok === false ? String(result.error || '设备执行失败。') : String(result.output || '工作区为空。')
    ElMessage.success('已通过 Brain 获取本机工作区信息。')
  } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '设备操作失败。') } finally { dispatchBusy.value = false }
}
async function dispatchReadText() {
  if (!registered.value || !workspaceId.value) return ElMessage.info('请先选择一个本地工作区。')
  if (!readPath.value.trim()) return ElMessage.info('请输入工作区内的相对文本路径。')
  readBusy.value = true; readOutput.value = ''
  try {
    const result = await brainClient.dispatchDevice(registered.value.deviceId, { tool: 'workspace.read_text', workspace_id: workspaceId.value, path: readPath.value.trim() })
    readOutput.value = result.ok === false ? String(result.error || '设备读取失败。') : String(result.output || '文件为空。')
    ElMessage.success('已通过 Brain 读取一次文本。')
  } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '文本读取失败。') } finally { readBusy.value = false }
}
async function remove(item: Device) { try { await ElMessageBox.confirm('撤销后该设备将不能继续连接 Brain。', '撤销设备', { type: 'warning' }); if (registered.value?.deviceId === item.id) await disconnect(); await brainClient.deleteDevice(item.id); registered.value = null; issuedToken.value = ''; await load(); ElMessage.success('设备已撤销。') } catch (cause) { if (cause !== 'cancel' && cause !== 'close') ElMessage.error(cause instanceof Error ? cause.message : '设备撤销失败。') } }
onMounted(() => { void load(); void loadWorkspaces().catch(cause => ElMessage.error(cause instanceof Error ? cause.message : '工作区加载失败。')); startStatusPolling() })
onBeforeUnmount(() => { if (statusTimer) clearInterval(statusTimer); if (registered.value) void window.tongyuDesktop.disconnectDevice(registered.value.deviceId) })
</script>
<template><section class="settings-card device-card"><div class="settings-card-head"><div><span class="eyebrow">DEVICES</span><h3>设备管理</h3></div><el-button text @click="load">刷新</el-button></div><p class="muted">注册设备用于本机工作区能力。连接后仅执行白名单中的工作区列表和文本读取命令。</p><div class="device-add"><el-input v-model="name" placeholder="设备名称" @keyup.enter="add" /><el-button type="primary" :loading="busy" @click="add">注册设备</el-button></div><el-alert v-if="issuedToken" title="设备 Token 已生成，请立即复制保存；离开此页面后不再显示。" type="warning" show-icon><template #default><div class="device-token"><code>{{ issuedToken }}</code><el-button size="small" @click="copyToken">复制 Token</el-button></div></template></el-alert><div v-if="registered" class="device-connect-actions"><el-tag :type="connection === 'connected' ? 'success' : connection === 'connecting' ? 'warning' : connection === 'error' ? 'danger' : 'info'">本机执行器：{{ connection }}</el-tag><el-button v-if="connection !== 'connected'" size="small" @click="connect">连接执行器</el-button><el-button v-else size="small" type="warning" plain @click="disconnect">断开</el-button></div><div v-if="registered && connection === 'connected'" class="device-dispatch"><div><strong>受控工作区联调</strong><p class="muted">通过 Brain dispatch 请求本机执行器列出工作区或读取一次指定文本。路径必须是工作区内的相对路径。</p></div><div class="device-dispatch-actions"><el-select v-model="workspaceId" placeholder="选择本地工作区" clearable><el-option v-for="workspace in workspaces" :key="workspace.id" :label="workspace.name" :value="workspace.id" /></el-select><el-button type="primary" :loading="dispatchBusy" :disabled="!workspaceId" @click="dispatchWorkspaceList">列出工作区</el-button></div><div class="device-dispatch-read"><el-input v-model="readPath" clearable placeholder="相对文本路径，例如 docs/readme.md" /><el-button :loading="readBusy" :disabled="!workspaceId || !readPath.trim()" @click="dispatchReadText">读取一次</el-button></div><pre v-if="dispatchOutput" class="device-dispatch-output">{{ dispatchOutput }}</pre><pre v-if="readOutput" class="device-dispatch-output">{{ readOutput }}</pre></div><el-empty v-if="!items.length" description="暂无设备" :image-size="55" /><div v-else class="device-list"><div v-for="item in items" :key="item.id" class="device-row"><div><strong>{{ item.name }}</strong><small>{{ item.id }} · {{ item.online ? '在线' : '离线' }}</small></div><el-button text type="danger" @click="remove(item)">撤销</el-button></div></div></section></template>
