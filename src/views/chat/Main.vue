<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { ElMessageBox } from 'element-plus'
import { useChatStore } from '@/stores/chat.store'
import { useAppStore } from '@/stores/app.store'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { brainClient } from '@/api/client'
import type { ComposerSubmission } from '@/components/ChatComposer.vue'
import ChatDetail from './Detail.vue'
import ChatForm from './Form.vue'
import ContextDialog from './ContextDialog.vue'

const chat = useChatStore()
const app = useAppStore()
const route = useRoute()
const router = useRouter()
const detailRef = ref<HTMLElement | null>(null)
const attachmentState = ref<'none' | 'available' | 'missing'>('none')
const contextVisible = ref(false)
let lastPrompt = ''
const errorLabel = computed(() => ({ network: '网络错误：', auth: '认证错误：', brain: 'Brain 服务错误：', cancelled: '请求已中断：', unknown: '请求失败：', none: '' }[chat.errorKind]))

async function open(id: string) { await chat.openSession(id); app.restoreSessionAttachment(id); attachmentState.value = app.sessionAttachmentState(id) }
async function create() { try { await chat.startSession() } catch (cause) { chat.error = cause instanceof Error ? cause.message : '新建会话失败。' } }
async function send(message: string, submission?: ComposerSubmission) {
  if (submission && (submission.employee_id || submission.team_id || submission.skill_id || submission.mode === 'auto' || submission.mode === 'advanced')) {
    try {
      const result = await brainClient.createJob({ instruction: message, employee_id: submission.employee_id, team_id: submission.team_id, skill_id: submission.skill_id, library_query: submission.library_query })
      ElMessage.success('任务已提交。')
      await router.push({ path: '/tasks', query: { task: result.task_id } })
    } catch (cause) { chat.error = cause instanceof Error ? cause.message : '任务提交失败。' }
    return
  }
  const attachment = app.localAttachment
  if (attachment && attachment.content.length > 50000) {
    try { await ElMessageBox.confirm(`当前段落约 ${attachment.content.length.toLocaleString()} 个字符，发送后可能增加响应时间。继续发送吗？`, '较大上下文确认', { confirmButtonText: '继续发送', cancelButtonText: '取消', type: 'warning' }) } catch { return }
  }
  const completed = await chat.send(message, attachment, { enable_thinking: submission?.thinking === 'low' || submission?.thinking === 'high' || submission?.thinking === 'xhigh' })
  if (completed && attachment) { app.recordSessionAttachment(chat.activeSessionId, attachment.id); app.clearLocalAttachment() }
}
async function previewAttachment() { const attachment = app.localAttachment; if (!attachment) return; await ElMessageBox.alert(attachment.content, `${attachment.name} · 预览`, { confirmButtonText: '关闭', customClass: 'attachment-preview', dangerouslyUseHTMLString: false }) }
function selectAttachmentSegment(index: number) { app.selectLocalAttachmentSegment(index) }
function attachRecent(id: string) { app.attachRecentAttachment(id) }
function removeRecent(id: string) { app.removeRecentAttachment(id) }
async function retry(index: number) { await chat.regenerate(index) }
async function edit(index: number, content: string) {
  if (!content.trim()) { chat.error = '消息不能为空。'; return }
  try { await chat.editAndResend(index, content) } catch (cause) { chat.error = cause instanceof Error ? cause.message : '编辑消息失败。' }
}
async function feedback(index: number, rating: 1 | -1) {
  try { await chat.feedback(index, rating) } catch (cause) { chat.error = cause instanceof Error ? cause.message : '反馈提交失败。' }
}
function stop() { chat.stop() }
async function exportSession() { try { await chat.exportActiveSession() } catch (cause) { chat.error = cause instanceof Error ? cause.message : '会话导出失败。' } }
function onChatHeaderAction(event: Event) {
  const action = (event as CustomEvent<'context' | 'export'>).detail
  if (action === 'context') contextVisible.value = true
  if (action === 'export') void exportSession()
}
async function scrollToBottom() { await nextTick(); if (detailRef.value) detailRef.value.scrollTop = detailRef.value.scrollHeight }

onMounted(async () => { window.addEventListener('tongyu:chat-header-action', onChatHeaderAction); try { await chat.loadSessions(); const prompt = typeof route.query.prompt === 'string' ? route.query.prompt.trim() : ''; if (prompt) { lastPrompt = prompt; await create(); await send(prompt) } else { const requestedSession = typeof route.query.session === 'string' ? route.query.session : ''; const target = chat.sessions.find(item => item.id === requestedSession) || chat.sessions[0]; if (target) await open(target.id); else await create() } await scrollToBottom() } catch (cause) { chat.error = cause instanceof Error ? cause.message : '聊天页面初始化失败。' } })
onUnmounted(() => window.removeEventListener('tongyu:chat-header-action', onChatHeaderAction))
watch(() => [chat.messages.length, chat.messages.at(-1)?.content], scrollToBottom)
watch(() => route.query.session, value => { const id = typeof value === 'string' ? value : ''; if (id && id !== chat.activeSessionId && chat.sessions.some(item => item.id === id)) void open(id) })
watch(() => route.query.prompt, async value => { const prompt = typeof value === 'string' ? value.trim() : ''; if (!prompt || prompt === lastPrompt) return; lastPrompt = prompt; await create(); await send(prompt) })
</script>

<template>
  <section class="chat-workspace">
    <section class="chat-panel">
      <el-alert v-if="attachmentState === 'missing'" class="chat-reference-alert" title="本地文件引用已失效，请重新选择文件。" type="warning" :closable="false" />
      <div ref="detailRef" class="chat-scroll"><ChatDetail :messages="chat.messages" :loading="chat.loadingMessages" :sending="chat.sending" @retry="retry" @edit="edit" @feedback="feedback" /></div>
      <div v-if="chat.error" class="chat-error-row"><p class="chat-error">{{ errorLabel }}{{ chat.error }}</p><el-button v-if="!chat.sending && chat.messages.at(-1)?.role === 'assistant'" size="small" @click="chat.retryLast">重试</el-button></div>
      <ChatForm :sending="chat.sending" :attachment="app.localAttachment" :recent-attachments="app.recentAttachments" @submit="send" @stop="stop" @clear-attachment="app.clearLocalAttachment" @preview-attachment="previewAttachment" @segment="selectAttachmentSegment" @attach-recent="attachRecent" @remove-recent="removeRecent" />
      <ContextDialog v-model="contextVisible" :session-id="chat.activeSessionId" />
    </section>
  </section>
</template>
