<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'
import { useAppStore } from '@/stores/app.store'
import LocalFileCard from './LocalFileCard.vue'
import WorkspaceCard from './WorkspaceCard.vue'
import DocumentParseCard from './DocumentParseCard.vue'
import MemoryCard from './MemoryCard.vue'
import DeviceCard from './DeviceCard.vue'
import ModelCard from './ModelCard.vue'
const router = useRouter(); const auth = useAuthStore(); const app = useAppStore(); const origin = ref(''); const tunnelBusy = ref(false); const tunnelBlocked = ref(false)
const tunnel = reactive({ host: '', port: 22, username: '', knownHosts: '', localPort: 18762 }); const tunnelState = ref<'idle' | 'connecting' | 'connected' | 'error'>('idle'); const tunnelMessage = ref('')
async function logout() { await auth.logout(); app.clearLocalContext(); await router.replace('/login') }
async function exportPersonalData() {
  try {
    const content = await (await import('@/api/client')).brainClient.exportPersonalData()
    const url = URL.createObjectURL(new Blob([content], { type: 'application/x-ndjson;charset=utf-8' }))
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `tongyu-personal-export-${new Date().toISOString().slice(0, 10)}.jsonl`; anchor.click(); URL.revokeObjectURL(url)
    ElMessage.success('个人数据已导出。')
  } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '个人数据导出失败。') }
}
let tunnelTimer: ReturnType<typeof setInterval> | undefined
async function refreshTunnelStatus() { const status = await window.tongyuDesktop.tunnelStatus(); tunnelState.value = status.status; tunnelMessage.value = status.message; const config = await window.tongyuDesktop.getConfig(); origin.value = config.brainOrigin; tunnelBlocked.value = config.tunnelBlocked }
async function connectTunnel() { tunnelBusy.value = true; try { const result = await window.tongyuDesktop.startTunnel({ ...tunnel }); await refreshTunnelStatus(); tunnelMessage.value = result.message; ElMessage.success('SSH 隧道已连接，后续 Brain 请求将走本地转发。') } catch (cause) { await refreshTunnelStatus(); tunnelState.value = 'error'; tunnelMessage.value = cause instanceof Error ? cause.message : 'SSH 隧道连接失败。'; ElMessage.error(tunnelMessage.value) } finally { tunnelBusy.value = false } }
async function disconnectTunnel() { tunnelBusy.value = true; try { const result = await window.tongyuDesktop.stopTunnel(); await refreshTunnelStatus(); tunnelMessage.value = result.message; ElMessage.success('SSH 隧道已断开。') } finally { tunnelBusy.value = false } }
onMounted(async () => { try { const config = await window.tongyuDesktop.getConfig(); origin.value = config.brainOrigin; tunnel.knownHosts = config.defaultKnownHosts; await refreshTunnelStatus(); tunnelTimer = setInterval(() => { if (!tunnelBusy.value) void refreshTunnelStatus().catch(() => {}) }, 1500); if (!auth.health) await auth.checkHealth() } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '设置页面初始化失败。') } })
onBeforeUnmount(() => { if (tunnelTimer) clearInterval(tunnelTimer) })
</script>
<template>
  <section class="settings-page">
    <div class="settings-grid">
      <section class="settings-card"><div class="settings-card-head"><div><span class="eyebrow">CONNECTION</span><h3>Brain 服务</h3></div><el-tag v-if="auth.health?.status === 'online'" type="success">在线</el-tag><el-tag v-else type="danger">未检查</el-tag></div><dl class="settings-list"><div><dt>服务地址</dt><dd>{{ origin || '读取中…' }}</dd></div><div><dt>版本</dt><dd>{{ auth.health?.version || '—' }}</dd></div><div><dt>模型</dt><dd>{{ auth.health?.model || '—' }}</dd></div><div><dt>认证方式</dt><dd>{{ auth.health?.authentication || '—' }}</dd></div></dl></section>
      <section class="settings-card account-card"><div class="settings-card-head"><div><span class="eyebrow">ACCOUNT</span><h3>当前账号</h3></div></div><div class="account-line"><span class="account-avatar">{{ auth.identity?.username?.slice(0, 1).toUpperCase() }}</span><div><strong>{{ auth.identity?.username || '未登录' }}</strong><small>{{ auth.identity?.account_id || '—' }}</small></div></div><div class="account-actions"><el-button plain @click="exportPersonalData">导出个人数据</el-button><el-button type="danger" plain @click="logout">退出登录</el-button></div></section>
      <section class="settings-card tunnel-card"><div class="settings-card-head"><div><span class="eyebrow">SSH TUNNEL</span><h3>安全隧道</h3></div><el-tag :type="tunnelState === 'connected' ? 'success' : tunnelState === 'error' ? 'danger' : 'info'">{{ tunnelState === 'connected' ? '已连接' : tunnelState === 'connecting' ? '连接中' : tunnelState === 'error' ? '连接失败' : '未连接' }}</el-tag></div><el-alert v-if="tunnelBlocked" title="SSH 隧道已断开，新的 Brain 请求已阻止" description="恢复隧道，或点击断开隧道以恢复远程 Brain 地址。" type="warning" show-icon :closable="false" /><el-form label-position="top" class="tunnel-form"><div class="tunnel-fields"><el-form-item label="SSH 主机"><el-input v-model="tunnel.host" placeholder="例如 ssh.example.com" /></el-form-item><el-form-item label="SSH 端口"><el-input-number v-model="tunnel.port" :min="1" :max="65535" controls-position="right" /></el-form-item><el-form-item label="SSH 用户名"><el-input v-model="tunnel.username" placeholder="使用密钥或 SSH Agent" /></el-form-item><el-form-item label="本地端口"><el-input-number v-model="tunnel.localPort" :min="1024" :max="65535" controls-position="right" /></el-form-item></div><el-form-item label="已验证的 known_hosts 文件"><el-input v-model="tunnel.knownHosts" /></el-form-item><p class="muted tunnel-help">仅使用系统 OpenSSH 密钥/Agent；强制 StrictHostKeyChecking，不保存 SSH 密码，不允许绕过主机密钥校验。{{ tunnelMessage }}</p><div class="tunnel-actions"><el-button v-if="tunnelState === 'connected' || tunnelBlocked" :loading="tunnelBusy" type="warning" plain @click="disconnectTunnel">断开隧道</el-button><el-button v-if="tunnelState !== 'connected'" :loading="tunnelBusy" type="primary" :disabled="!tunnel.host || !tunnel.username || !tunnel.knownHosts" @click="connectTunnel">连接 SSH 隧道</el-button></div></el-form></section>
      <ModelCard />
      <LocalFileCard />
      <WorkspaceCard />
      <DocumentParseCard />
      <MemoryCard />
      <DeviceCard />
    </div>
  </section>
</template>
