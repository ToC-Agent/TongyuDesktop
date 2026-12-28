<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

type Workspace = { id: string; name: string; root: string; createdAt: string }
const workspaces = ref<Workspace[]>([])
const loading = ref(false)
const error = ref('')

async function load() {
  try { error.value = ''; workspaces.value = await window.tongyuDesktop.listWorkspaces() } catch (cause) { error.value = cause instanceof Error ? cause.message : '读取工作区失败。' }
}

async function addWorkspace() {
  loading.value = true
  try {
    const workspace = await window.tongyuDesktop.pickWorkspace()
    if (workspace) {
      await load()
      window.dispatchEvent(new Event('tongyu:workspaces-changed'))
      ElMessage.success('本地工作区已登记。')
    }
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '登记工作区失败。')
  } finally {
    loading.value = false
  }
}

async function removeWorkspace(workspace: Workspace) {
  try {
    await ElMessageBox.confirm(`确定移除“${workspace.name}”吗？只会移除登记信息，不会删除本地文件。`, '移除工作区', { type: 'warning' })
    await window.tongyuDesktop.removeWorkspace(workspace.id)
    await load()
    window.dispatchEvent(new Event('tongyu:workspaces-changed'))
    ElMessage.success('工作区登记已移除。')
  } catch {
    // 用户取消确认时不提示。
  }
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium' }).format(new Date(value))
}

onMounted(load)
</script>

<template>
  <section class="settings-card workspace-card">
    <div class="settings-card-head">
      <div><span class="eyebrow">LOCAL WORKSPACE</span><h3>本地工作区</h3></div>
      <el-button type="primary" :loading="loading" @click="addWorkspace">登记文件夹</el-button>
    </div>
    <p class="muted workspace-help">仅登记你明确选择的文件夹位置；当前不会扫描目录、读取文件或执行命令。</p>
    <el-alert v-if="error" :title="error" type="error" show-icon />
    <el-empty v-if="!workspaces.length" description="尚未登记本地工作区" :image-size="54" />
    <div v-else class="workspace-list">
      <div v-for="workspace in workspaces" :key="workspace.id" class="workspace-row">
        <div class="workspace-info"><strong>{{ workspace.name }}</strong><span>{{ workspace.root }}</span><small>登记于 {{ formatDate(workspace.createdAt) }}</small></div>
        <el-button type="danger" link @click="removeWorkspace(workspace)">移除</el-button>
      </div>
    </div>
  </section>
</template>
