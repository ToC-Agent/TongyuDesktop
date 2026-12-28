import { defineStore } from 'pinia'
import { ref } from 'vue'
import { createSession, deleteSession, getSession, listSessions } from '@/api/sessions'
import { brainClient, BrainRequestError } from '@/api/client'
import { streamChat } from '@/api/chat'
import type { ChatMessage, ChatSendOptions, Session } from '@/api/types'

export const useChatStore = defineStore('chat', () => {
  const sessions = ref<Session[]>([])
  const activeSessionId = ref('')
  const messages = ref<ChatMessage[]>([])
  const loadingSessions = ref(false)
  const loadingMessages = ref(false)
  const sending = ref(false)
  const error = ref('')
  const errorKind = ref<'none' | 'network' | 'auth' | 'brain' | 'cancelled' | 'unknown'>('none')
  let abortController: AbortController | null = null

  async function loadSessions() {
    loadingSessions.value = true
    try {
      const latest = (await listSessions()).items
      sessions.value = latest.map((session) => {
        const firstPrompt = messages.value[0]?.content
        if (session.id === activeSessionId.value && firstPrompt && /^新对话$|^New conversation$/i.test(session.title)) {
          return { ...session, title: makeTitle(firstPrompt) }
        }
        return session
      })
    } finally { loadingSessions.value = false }
  }

  async function openSession(sessionId: string) {
    activeSessionId.value = sessionId
    loadingMessages.value = true
    error.value = ''
    errorKind.value = 'none'
    try { messages.value = (await getSession(sessionId)).messages } catch (cause) { error.value = cause instanceof Error ? cause.message : '会话读取失败。' } finally { loadingMessages.value = false }
  }

  async function startSession() {
    const result = await createSession('新对话')
    await loadSessions()
    await openSession(result.session_id)
  }

  function makeTitle(content: string) {
    const compact = content.replace(/\s+/g, ' ').trim()
    return compact.length > 28 ? `${compact.slice(0, 28)}…` : compact
  }

  async function runStream(content: string, appendUser: boolean, localSource?: ChatMessage['local_source'], options?: ChatSendOptions): Promise<boolean> {
    if (!activeSessionId.value || sending.value) return false
    abortController?.abort()
    abortController = new AbortController()
    sending.value = true
    error.value = ''
    if (appendUser) messages.value.push({ role: 'user', content, local_source: localSource })
    messages.value.push({ role: 'assistant', content: '' })
    const assistant = messages.value[messages.value.length - 1]
    let completed = false
    const active = sessions.value.find(item => item.id === activeSessionId.value)
    if (active && /^新对话$|^New conversation$/i.test(active.title)) active.title = makeTitle(content)
    try {
      await streamChat(activeSessionId.value, content, (event) => {
        if ('request_id' in event && event.request_id) assistant.request_id = event.request_id
        if (event.type === 'delta') assistant.content += event.text
        if (event.type === 'error') throw new Error(event.message || 'Brain 生成失败。')
      }, abortController.signal, options)
      await loadSessions()
      completed = true
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') {
        errorKind.value = 'cancelled'
        if (!assistant.content) assistant.content = '已停止生成，可点击“重新生成”继续。'
      } else {
        const message = cause instanceof Error ? cause.message : ''
        errorKind.value = cause instanceof BrainRequestError && (cause.status === 401 || cause.status === 403) ? 'auth' : cause instanceof BrainRequestError && cause.status === 0 ? 'network' : /网络|fetch|连接|timeout|超时/i.test(message) ? 'network' : /Brain|服务|生成/i.test(message) ? 'brain' : 'unknown'
        error.value = message || '消息发送失败。'
        if (!assistant.content) assistant.content = '这次回答没有完成，请重试。'
      }
    } finally {
      sending.value = false
      abortController = null
    }
    return completed
  }

  async function removeSession(sessionId: string) {
    await deleteSession(sessionId)
    sessions.value = sessions.value.filter(item => item.id !== sessionId)
    if (activeSessionId.value === sessionId) {
      activeSessionId.value = ''
      messages.value = []
    }
  }

  async function send(message: string, attachment?: { id: string; name: string; kind: string; content: string; truncated?: boolean; segmentIndex: number; segments: string[] } | null, options?: ChatSendOptions) {
    const content = attachment
      ? `${message.trim()}\n\n[本地文件：${attachment.name}]${attachment.truncated ? '（内容已截断）' : ''}\n${attachment.content}\n[本地文件结束]`
      : message.trim()
    if (!content) return
    return runStream(content, true, attachment ? { id: attachment.id, name: attachment.name, kind: attachment.kind, segment: (attachment.segmentIndex || 0) + 1, total_segments: attachment.segments?.length || 1 } : undefined, options)
  }

  async function regenerate(messageIndex: number) {
    if (sending.value || messages.value[messageIndex]?.role !== 'assistant') return
    const user = messages.value[messageIndex - 1]
    if (!user || user.role !== 'user') return
    const retryCount = (messages.value[messageIndex].retry_count || 0) + 1
    messages.value = messages.value.slice(0, messageIndex)
    await runStream(user.content, false)
    const assistant = messages.value[messages.value.length - 1]
    if (assistant?.role === 'assistant') assistant.retry_count = retryCount
  }

  async function retryLast() {
    const index = messages.value.length - 1
    if (index > 0 && messages.value[index]?.role === 'assistant' && messages.value[index - 1]?.role === 'user') await regenerate(index)
  }

  async function editAndResend(messageIndex: number, content: string) {
    const next = content.trim()
    if (!next || sending.value || messages.value[messageIndex]?.role !== 'user') return
    messages.value = messages.value.slice(0, messageIndex)
    await runStream(next, true)
  }

  async function feedback(messageIndex: number, rating: 1 | -1) {
    const message = messages.value[messageIndex]
    if (!message?.request_id || message.feedback === rating) return
    await brainClient.feedback(message.request_id, rating)
    message.feedback = rating
  }

  async function exportActiveSession() {
    if (!activeSessionId.value) return
    const content = await brainClient.exportSession(activeSessionId.value)
    const blob = new Blob([content], { type: 'application/x-ndjson;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `tongyu-session-${activeSessionId.value.slice(0, 12)}.jsonl`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  function stop() { abortController?.abort(); abortController = null }

  return { sessions, activeSessionId, messages, loadingSessions, loadingMessages, sending, error, errorKind, loadSessions, openSession, startSession, removeSession, send, regenerate, retryLast, editAndResend, feedback, exportActiveSession, stop }
})
