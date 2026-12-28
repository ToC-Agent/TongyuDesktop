<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'
import ChatComposer, { type ComposerContextOption, type ComposerSubmission } from '@/components/ChatComposer.vue'
import { useModelStore } from '@/stores/model.store'
import { useAppStore } from '@/stores/app.store'
import { brainClient } from '@/api/client'
import { openModelConfigWindow } from '@/windows/open'

const props = defineProps<{ sending: boolean; attachment?: { id: string; name: string; kind: string; content: string; truncated?: boolean; segmentIndex: number; segments: string[] } | null; recentAttachments?: { id: string; name: string; kind: string }[] }>()
const emit = defineEmits<{ submit: [message: string, submission: ComposerSubmission]; stop: []; clearAttachment: []; previewAttachment: []; segment: [index: number]; attachRecent: [id: string]; removeRecent: [id: string] }>()
const router = useRouter(); const app = useAppStore(); const models = useModelStore()
const contexts = ref<ComposerContextOption[]>([]); const contextLoading = ref(false); const contextTags = ref<ComposerContextOption[]>([]); const thinking = ref<string | null>(null)
const modelOptions = computed(() => [{ id: 'auto', label: '自动推荐', description: '由 Brain 选择默认模型' }, ...models.items.map(item => ({ id: item.id, label: item.scope === 'private' ? `${item.model} · 自定义` : item.model, description: item.protocol || item.id }))])
const modelLabel = computed(() => models.items.find(item => item.id === models.selection)?.model || (models.selection === 'auto' ? '自动推荐' : '模型'))

async function loadContexts() {
  if (contextLoading.value || contexts.value.length) return
  contextLoading.value = true
  try {
    const [agents, caps] = await Promise.all([brainClient.experts(), brainClient.capabilities()])
    contexts.value = [
      ...(agents.items || []).map(item => ({ id: `expert:${item.id}`, label: item.name, description: item.scope === 'private' ? '私人专家' : '公共专家', category: 'expert' as const, kind: 'employee' as const, disabled: item.enabled === false })),
      ...(caps.teams || []).map(item => ({ id: `team:${item.id}`, label: item.name, description: item.description || '专家团协作', category: 'expert' as const, kind: 'team' as const })),
      ...(caps.skills || []).map(item => ({ id: `skill:${item.id}`, label: item.name, description: item.description || '可调用技能', category: 'skill' as const, kind: 'skill' as const })),
      ...(caps.connectors || []).map(item => ({ id: `connector:${item.id}`, label: item.name, description: item.description || item.status, category: 'connector' as const, kind: 'connector' as const, disabled: !['available', 'approval_required'].includes(item.status) })),
    ]
  } catch (cause) { ElMessage.warning(cause instanceof Error ? cause.message : '专家、技能和连接器加载失败。') } finally { contextLoading.value = false }
}
function selectContext(option: ComposerContextOption) {
  if (option.disabled) return
  const sameCategory = contextTags.value.filter(item => item.category !== option.category)
  contextTags.value = [...sameCategory, option]
}
function removeContext(id: string) { contextTags.value = contextTags.value.filter(item => item.id !== id) }
function buildSubmission(tags: ComposerContextOption[]): ComposerSubmission {
  const submission: ComposerSubmission = { context_ids: tags.map(item => item.id), thinking: thinking.value, model: models.selection }
  const mode = tags.find(item => item.category === 'mode')
  if (mode) submission.mode = mode.id.replace('mode:', '')
  const expert = tags.find(item => item.category === 'expert')
  if (expert?.kind === 'team') submission.team_id = expert.id.replace('team:', '')
  if (expert?.kind === 'employee') submission.employee_id = expert.id.replace('expert:', '')
  const skill = tags.find(item => item.category === 'skill')
  if (skill) submission.skill_id = skill.id.replace('skill:', '')
  return submission
}
function submit(message: string, tags: ComposerContextOption[]) {
  if (props.sending || !message.trim()) return
  emit('submit', message.trim(), buildSubmission(tags)); contextTags.value = []
}
async function chooseModel(id: string) { try { await models.choose(id); ElMessage.success('聊天模型已切换。') } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '模型切换失败。') } }
async function pickFile() {
  try {
    const picked = await window.tongyuDesktop.pickAttachmentFile()
    if (!picked) return
    const result = picked.kind === 'text' ? await window.tongyuDesktop.readApprovedTextFile(picked.path) : await window.tongyuDesktop.parseWorkspaceDocument(picked.path)
    app.setLocalAttachment({ name: picked.path.split(/[\\/]/).pop() || '本地文件', kind: picked.kind, content: result.content })
    ElMessage.success('文件已读取并附加到本次对话。')
  } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '文件读取失败。') }
}
function openLocalContext() { void router.push('/settings') }
function openLibrary() { void router.push('/library') }
async function configureModel() { try { await openModelConfigWindow() } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '模型配置窗口无法打开。') } }
onMounted(() => { void models.load(); void loadContexts() })
</script>

<template>
  <div class="chat-composer-shell">
    <div v-if="recentAttachments?.length && !attachment" class="recent-attachments"><span>最近解析文件</span><span v-for="item in recentAttachments" :key="item.id" class="recent-attachment-item"><el-button text @click="emit('attachRecent', item.id)">{{ item.kind.toUpperCase() }} · {{ item.name }}</el-button><el-button text type="danger" @click="emit('removeRecent', item.id)">×</el-button></span></div>
    <ChatComposer :sending="sending" :attachment="attachment" :show-toolbar="true" :thinking="thinking" :model-label="modelLabel" :model-options="modelOptions" :selected-model="models.selection" :context-options="contexts" :context-tags="contextTags" placeholder="输入你想完成的工作…" @submit="submit" @stop="emit('stop')" @upload="pickFile" @attachment-preview="emit('previewAttachment')" @attachment-segment="emit('segment', $event)" @attachment-remove="emit('clearAttachment')" @thinking-change="thinking = $event" @model-change="chooseModel" @configure-model="configureModel" @test-model="ElMessage.info('当前模型已由 Brain 选择，发送一条消息即可验证连接。')" @context-select="selectContext" @context-remove="removeContext" />
    <div class="chat-form-shortcuts"><el-button text size="small" @click="openLocalContext">添加本地上下文</el-button><el-button text size="small" @click="openLibrary">从资料库检索</el-button><span>{{ contextLoading ? '正在加载能力目录…' : 'Enter 发送 · Shift + Enter 换行' }}{{ attachment ? ' · 发送时将附加当前文件段落' : '' }}</span></div>
  </div>
</template>
