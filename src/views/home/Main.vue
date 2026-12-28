<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth.store'
import { useRouter } from 'vue-router'
import ChatComposer, { type ComposerContextOption, type ComposerSubmission } from '@/components/ChatComposer.vue'
import { brainClient } from '@/api/client'
import { useAppStore } from '@/stores/app.store'
import { useModelStore } from '@/stores/model.store'
import { openModelConfigWindow } from '@/windows/open'
const auth = useAuthStore()
const app = useAppStore()
const models = useModelStore()
const router = useRouter()
const parallel = ref(3)
const thinking = ref<string | null>(null)
const selectedModel = ref('auto')
const contexts = ref<ComposerContextOption[]>([])
const contextTags = ref<ComposerContextOption[]>([])
const modelOptions = computed(() => [{ id: 'auto', label: '自动推荐', description: '由 Brain 选择默认模型' }, ...models.items.map(item => ({ id: item.id, label: item.scope === 'private' ? `${item.model} · 自定义` : item.model, description: item.protocol || item.id }))])
const modelLabel = computed(() => models.items.find(item => item.id === selectedModel.value)?.model || (selectedModel.value === 'auto' ? '自动推荐' : '模型'))
function buildSubmission(tags: ComposerContextOption[]): ComposerSubmission {
  const submission: ComposerSubmission = { context_ids: tags.map(item => item.id), thinking: thinking.value, model: selectedModel.value }
  const mode = tags.find(item => item.category === 'mode')
  if (mode) submission.mode = mode.id.replace('mode:', '')
  const expert = tags.find(item => item.category === 'expert')
  if (expert?.kind === 'team') submission.team_id = expert.id.replace('team:', '')
  if (expert?.kind === 'employee') submission.employee_id = expert.id.replace('expert:', '')
  const skill = tags.find(item => item.category === 'skill')
  if (skill) submission.skill_id = skill.id.replace('skill:', '')
  return submission
}
function selectContext(option: ComposerContextOption) { contextTags.value = [...contextTags.value.filter(item => item.category !== option.category), option] }
function removeContext(id: string) { contextTags.value = contextTags.value.filter(item => item.id !== id) }
async function sendFromHome(message: string, tags: ComposerContextOption[]) {
  if (!message.trim()) return
  const submission = buildSubmission(tags)
  const attachment = app.localAttachment
  const instruction = attachment
    ? `${message.trim()}\n\n[本地文件：${attachment.name}]${attachment.truncated ? '（内容已截断）' : ''}\n${attachment.content}\n[本地文件结束]`
    : message.trim()
  if (submission.employee_id || submission.team_id || submission.skill_id || submission.mode === 'auto' || submission.mode === 'advanced') {
    try {
      const result = await brainClient.createJob({ instruction, employee_id: submission.employee_id, team_id: submission.team_id, skill_id: submission.skill_id, library_query: submission.library_query })
      ElMessage.success('任务已提交。')
      app.clearLocalAttachment()
      await router.push({ path: '/tasks', query: { task: result.task_id } })
    } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '任务提交失败。') }
    return
  }
  router.push({ path: '/chat', query: { prompt: message.trim() } })
}
async function pickFile() {
  try {
    const picked = await window.tongyuDesktop.pickAttachmentFile()
    if (!picked) return
    const result = picked.kind === 'text' ? await window.tongyuDesktop.readApprovedTextFile(picked.path) : await window.tongyuDesktop.parseWorkspaceDocument(picked.path)
    app.setLocalAttachment({ name: picked.path.split(/[\\/]/).pop() || '本地文件', kind: picked.kind, content: result.content })
    ElMessage.success('文件已读取并附加到本次消息。')
  } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '文件读取失败。') }
}
async function previewAttachment() {
  const attachment = app.localAttachment
  if (!attachment) return
  await ElMessageBox.alert(attachment.content, `${attachment.name} · 预览`, { confirmButtonText: '关闭', customClass: 'attachment-preview', dangerouslyUseHTMLString: false })
}
function selectAttachmentSegment(index: number) { app.selectLocalAttachmentSegment(index) }
function testModel() { ElMessage.info('当前模型已由 Brain 选择，发送一条消息即可验证连接。') }
async function configureModel() {
  try { await openModelConfigWindow() } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '模型配置窗口无法打开。') }
}
function handleThinkingChange(value: string | null) { thinking.value = value }
function handleParallelChange(value: { maxParallel: number; retries: number }) { parallel.value = value.maxParallel }
async function handleModelChange(value: string) {
  try {
    await models.choose(value)
    selectedModel.value = models.selection
    ElMessage.success('聊天模型已切换。')
  } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '模型切换失败。') }
}
onMounted(async () => {
  try {
    const [agents, capabilities] = await Promise.all([brainClient.experts(), brainClient.capabilities(), models.load()])
    selectedModel.value = models.selection || 'auto'
    contexts.value = [
      ...(agents.items || []).map(item => ({ id: `expert:${item.id}`, label: item.name, description: item.scope === 'private' ? '私人专家' : '公共专家', category: 'expert' as const, kind: 'employee' as const, disabled: item.enabled === false })),
      ...(capabilities.teams || []).map(item => ({ id: `team:${item.id}`, label: item.name, description: item.description || '专家团协作', category: 'expert' as const, kind: 'team' as const })),
      ...(capabilities.skills || []).map(item => ({ id: `skill:${item.id}`, label: item.name, description: item.description || '可调用技能', category: 'skill' as const, kind: 'skill' as const })),
      ...(capabilities.connectors || []).map(item => ({ id: `connector:${item.id}`, label: item.name, description: item.description || item.status, category: 'connector' as const, kind: 'connector' as const, disabled: !['available', 'approval_required'].includes(item.status) })),
    ]
  } catch (cause) { ElMessage.warning(cause instanceof Error ? cause.message : '能力目录加载失败。') }
})
</script>

<template>
  <div class="home-page">
    <section class="new-task-stage">
      <div class="new-task-intro"><h2>你好，{{ auth.identity?.username }}。</h2><p>今天想让 Tongyu 帮你完成什么？</p></div>
      <div class="scene-pills"><button @click="$router.push('/experts')">调用专家</button><button @click="$router.push('/library')">检索资料</button><button @click="$router.push('/tasks')">定时执行</button></div>
      <ChatComposer
        :parallel="parallel"
        :attachment="app.localAttachment"
        :thinking="thinking"
        :selected-model="selectedModel"
        :model-label="modelLabel"
        :model-options="modelOptions"
        :context-options="contexts"
        :context-tags="contextTags"
        @submit="sendFromHome"
        @upload="pickFile"
        @attachment-preview="previewAttachment"
        @attachment-segment="selectAttachmentSegment"
        @attachment-remove="app.clearLocalAttachment"
        @thinking-change="handleThinkingChange"
        @parallel-change="handleParallelChange"
        @model-change="handleModelChange"
        @test-model="testModel"
        @configure-model="configureModel"
        @context-select="selectContext"
        @context-remove="removeContext"
      />
    </section>
  </div>
</template>
