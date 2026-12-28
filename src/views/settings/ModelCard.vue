<script setup lang="ts">
import { onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth.store'
import { useModelStore } from '@/stores/model.store'
import { openModelConfigWindow } from '@/windows/open'

const auth = useAuthStore()
const models = useModelStore()
async function choose() {
  if (!models.selection) return
  try {
    await models.choose(models.selection)
    ElMessage.success('模型选择已保存。')
    await auth.checkHealth()
  } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '模型选择失败。') }
}

async function openConfig() {
  try { await openModelConfigWindow() }
  catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '模型配置窗口无法打开。') }
}

onMounted(() => { void models.load() })
</script>

<template>
  <section class="settings-card model-card">
    <div class="settings-card-head"><div><span class="eyebrow">MODEL</span><h3>模型</h3></div><el-tag type="success">Brain 管理</el-tag></div>
    <div class="model-select-row"><div class="model-select-controls"><label class="model-select-label" for="model-selection">当前选择模型</label><el-select id="model-selection" v-model="models.selection" :loading="models.loading || models.saving" aria-label="当前选择模型" placeholder="读取模型列表" @change="choose"><el-option label="自动推荐" value="auto" /><el-option v-for="item in models.items" :key="item.id" :label="`${item.model}${item.scope === 'private' ? ' · 自定义' : ''}`" :value="item.id"><span>{{ item.model }}</span><small>{{ item.scope === 'private' ? '个人配置' : item.thinking_levels?.join(' / ') || '标准推理' }}</small></el-option></el-select><el-button class="model-refresh-button" text :loading="models.loading" aria-label="刷新模型列表" @click="models.load(true)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.34 5.66M20 4v7h-7" /></svg></el-button></div><el-button class="model-config-button" type="primary" @click="openConfig">模型配置</el-button></div>
    <el-alert v-if="models.error" :title="models.error" type="warning" show-icon />
    <p class="muted settings-help">配置窗口可移出主窗口。自定义模型保存在 Brain 当前账号；API Key 只提交给 Brain。</p>
  </section>
</template>
