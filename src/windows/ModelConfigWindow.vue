<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { brainClient } from '@/api/client'
import type { ModelConfig } from '@/api/types'
import { useThemeStore } from '@/stores/theme.store'

const theme = useThemeStore()
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const dirty = ref(false)
const initializing = ref(true)
const syncingForm = ref(false)
const config = reactive<ModelConfig>({ providers: {}, default: 'qwen', expert_bindings: {}, fallback: {} })
const selected = ref('')
const apiKey = ref('')
const hasKey = ref(false)
const clearKey = ref(false)
const bindings = ref('{}')
const fallback = ref('{}')
const form = reactive({ id: '', protocol: 'openai', base_url: '', model: '' })

function clone(value: ModelConfig): ModelConfig {
  return {
    providers: Object.fromEntries(Object.entries(value.providers || {}).map(([id, item]) => [id, { ...item }])),
    default: value.default || 'qwen',
    expert_bindings: { ...(value.expert_bindings || {}) },
    fallback: { ...(value.fallback || {}) },
  }
}

function fill(id = selected.value) {
  syncingForm.value = true
  selected.value = id
  const item = config.providers[id]
  if (!item) {
    Object.assign(form, { id: '', protocol: 'openai', base_url: '', model: '' })
    apiKey.value = ''
    hasKey.value = false
    clearKey.value = false
    queueMicrotask(() => { syncingForm.value = false })
    return
  }
  Object.assign(form, { id, protocol: item.protocol || 'openai', base_url: item.base_url || '', model: item.model || '' })
  apiKey.value = ''
  hasKey.value = Boolean(item.has_key)
  clearKey.value = false
  queueMicrotask(() => { syncingForm.value = false })
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const context = await window.tongyuDesktop.getDesktopWindowContext()
    if (!context?.authToken) throw new Error('登录会话不可用，请关闭窗口并重新登录。')
    brainClient.setToken(context.authToken)
    const result = await brainClient.modelConfig()
    Object.assign(config, clone(result.config))
    bindings.value = JSON.stringify(config.expert_bindings, null, 2)
    fallback.value = JSON.stringify(config.fallback, null, 2)
    fill(Object.keys(config.providers)[0] || '')
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '自定义模型配置加载失败。'
  } finally {
    loading.value = false
    initializing.value = false
  }
}

function upsert() {
  const id = form.id.trim()
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id) || id === 'qwen' || id === 'auto' || !form.base_url.trim() || !form.model.trim()) {
    ElMessage.warning('配置 ID、Base URL 和 Model ID 必须填写正确。')
    return
  }
  const old = config.providers[id]
  const item = {
    protocol: form.protocol,
    base_url: form.base_url.trim(),
    model: form.model.trim(),
    clear_key: clearKey.value,
  } as ModelConfig['providers'][string]
  if (apiKey.value.trim()) item.api_key = apiKey.value.trim()
  if (old?.has_key) item.has_key = true
  config.providers[id] = item
  fill(id)
  dirty.value = true
  ElMessage.success('模型已加入待保存配置。')
}

async function remove() {
  if (!selected.value) return
  try {
    await ElMessageBox.confirm(`删除自定义模型“${selected.value}”？`, '确认删除', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch { return }
  delete config.providers[selected.value]
  if (config.default === selected.value) config.default = 'qwen'
  fill(Object.keys(config.providers)[0] || '')
  dirty.value = true
}

async function save() {
  try {
    const expertBindings = JSON.parse(bindings.value)
    const fallbackConfig = JSON.parse(fallback.value)
    if (!expertBindings || typeof expertBindings !== 'object' || Array.isArray(expertBindings) || !fallbackConfig || typeof fallbackConfig !== 'object' || Array.isArray(fallbackConfig)) throw new Error('专家绑定和故障切换必须是 JSON 对象。')
    config.expert_bindings = expertBindings
    config.fallback = fallbackConfig
  } catch (cause) {
    ElMessage.warning(cause instanceof Error ? cause.message : 'JSON 配置无效。')
    return
  }
  saving.value = true
  try {
    await brainClient.saveModelConfig(clone(config))
    dirty.value = false
    await window.tongyuDesktop.setDesktopWindowDirty(false)
    await window.tongyuDesktop.notifyDesktopWindowParent({ type: 'model-config-saved' })
    ElMessage.success('自定义模型配置已保存。')
    await window.tongyuDesktop.closeDesktopWindow()
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '个人模型配置保存失败。')
  } finally { saving.value = false }
}

function cancel() {
  void window.tongyuDesktop.closeDesktopWindow()
}

watch([config, bindings, fallback], () => {
  if (!initializing.value) dirty.value = true
}, { deep: true })
watch([form, apiKey, clearKey], () => {
  if (!initializing.value && !syncingForm.value) dirty.value = true
}, { deep: true })
watch(dirty, value => { void window.tongyuDesktop.setDesktopWindowDirty(value) })

onMounted(() => {
  theme.apply(theme.theme)
  void load()
})
</script>

<template>
  <main class="desktop-tool-window">
    <header class="desktop-tool-header">
      <div><span class="eyebrow">MODEL CONFIGURATION</span><h1>配置自定义模型</h1><p>配置保存到 Brain 当前账号；API Key 不由桌面端持久化。</p></div>
      <el-tag type="info" effect="plain">独立工具窗口</el-tag>
    </header>

    <section class="desktop-tool-content">
      <el-skeleton v-if="loading" :rows="8" animated />
      <template v-else>
        <el-alert v-if="error" :title="error" type="warning" show-icon :closable="false" />
        <el-form v-else label-position="top">
          <el-form-item label="已配置模型"><el-select :model-value="selected" placeholder="新增模型" clearable @update:model-value="fill"><el-option v-for="(item, id) in config.providers" :key="id" :label="`${id} · ${item.model}`" :value="id" /></el-select></el-form-item>
          <div class="model-config-grid"><el-form-item label="配置 ID"><el-input v-model="form.id" :disabled="Boolean(selected)" placeholder="例如 deepseek" /></el-form-item><el-form-item label="接口协议"><el-select v-model="form.protocol"><el-option label="OpenAI Compatible" value="openai" /><el-option label="Anthropic" value="anthropic" /><el-option label="Gemini" value="gemini" /></el-select></el-form-item></div>
          <el-form-item label="Base URL"><el-input v-model="form.base_url" placeholder="https://api.example.com/v1" /></el-form-item>
          <el-form-item label="Model ID"><el-input v-model="form.model" placeholder="服务端模型名称" /></el-form-item>
          <el-form-item label="API Key"><el-input v-model="apiKey" type="password" show-password :placeholder="hasKey ? '已保存，留空保留原密钥' : '输入 API Key（可选）'" /><el-checkbox v-model="clearKey">清除已保存的 API Key</el-checkbox></el-form-item>
          <div class="model-config-actions"><el-button @click="upsert">添加 / 更新模型</el-button><el-button v-if="selected" type="danger" plain @click="remove">删除选中模型</el-button></div>
          <el-form-item label="默认模型"><el-select v-model="config.default"><el-option label="共享默认模型" value="qwen" /><el-option v-for="(item, id) in config.providers" :key="id" :label="`${id} · ${item.model}`" :value="id" /></el-select></el-form-item>
          <el-form-item label="专家绑定（JSON）"><el-input v-model="bindings" type="textarea" :rows="3" /></el-form-item>
          <el-form-item label="故障切换（JSON）"><el-input v-model="fallback" type="textarea" :rows="3" /></el-form-item>
        </el-form>
      </template>
    </section>

    <footer class="desktop-tool-footer"><span>{{ error ? '配置未加载' : dirty ? '有未保存的修改' : '配置已同步' }}</span><div><el-button @click="cancel">取消</el-button><el-button type="primary" :loading="saving" :disabled="loading || Boolean(error)" @click="save">保存配置</el-button></div></footer>
  </main>
</template>
