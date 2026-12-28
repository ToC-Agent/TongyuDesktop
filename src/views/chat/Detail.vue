<script setup lang="ts">
import { computed, ref } from 'vue'
import DOMPurify from 'dompurify'
import { marked } from 'marked'
import hljs from 'highlight.js/lib/common'
import type { ChatMessage } from '@/api/types'

const props = defineProps<{ messages: ChatMessage[]; loading: boolean; sending: boolean }>()
const emit = defineEmits<{ retry: [index: number]; edit: [index: number, content: string]; feedback: [index: number, rating: 1 | -1] }>()
const editingIndex = ref<number | null>(null)
const editingContent = ref('')
function escapeAttribute(value: string) { return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;') }
function decodeHtml(content: string) { const source = document.createElement('textarea'); source.innerHTML = content; return source.value }
function codeMarkup(content: string) { return encodeURIComponent(decodeHtml(content)) }
function highlightCode(code: string, attributes: string) {
  const source = decodeHtml(code)
  const language = attributes.match(/language-([\w-]+)/)?.[1]
  const highlighted = language && hljs.getLanguage(language) ? hljs.highlight(source, { language }).value : hljs.highlightAuto(source).value
  return { source, highlighted, language }
}
function renderMarkdown(content: string) {
  const html = marked.parse(content, { async: false }) as string
  return html.replace(/<pre><code([^>]*)>([\s\S]*?)<\/code><\/pre>/g, (_match, attributes, code) => {
    const result = highlightCode(code, attributes)
    const label = result.language || 'text'
    return `<div class="code-block"><div class="code-block-head"><span>${label}</span><button class="code-copy" data-code="${escapeAttribute(codeMarkup(code))}">复制代码</button></div><pre><code${attributes}>${result.highlighted}</code></pre></div>`
  })
}
const rendered = computed(() => props.messages.map(message => ({ ...message, html: message.role === 'assistant' ? DOMPurify.sanitize(renderMarkdown(message.content || (props.sending ? '正在思考…' : ''))) : '' })))
function startEdit(index: number, content: string) {
  editingIndex.value = index
  editingContent.value = content
}
function cancelEdit() {
  editingIndex.value = null
  editingContent.value = ''
}
function saveEdit(index: number) {
  const content = editingContent.value.trim()
  if (!content) return
  emit('edit', index, content)
  cancelEdit()
}
function onEditKeydown(event: KeyboardEvent, index: number) {
  if (event.key === 'Escape') { event.preventDefault(); cancelEdit() }
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); saveEdit(index) }
}
function onMessageClick(event: MouseEvent, index: number, message: ChatMessage) {
  const target = event.target as HTMLElement
  const copy = target.closest<HTMLButtonElement>('.code-copy')
  if (copy) navigator.clipboard.writeText(decodeURIComponent(copy.dataset.code || '')).then(() => { copy.textContent = '已复制'; window.setTimeout(() => { copy.textContent = '复制代码' }, 1200) }).catch(() => { copy.textContent = '复制失败'; window.setTimeout(() => { copy.textContent = '复制代码' }, 1200) })
  if (target.closest('.message-retry')) emit('retry', index)
  const feedback = target.closest<HTMLButtonElement>('[data-feedback]')?.dataset.feedback
  if (feedback === 'up' || feedback === 'down') emit('feedback', index, feedback === 'up' ? 1 : -1)
}
</script>

<template>
  <el-skeleton v-if="loading" :rows="8" animated class="chat-loading" />
  <div v-else-if="!messages.length" class="chat-empty"><div class="empty-orbit">✦</div><h3>从一个问题开始</h3><p>把你的目标、背景或疑问交给 Tongyu。</p></div>
  <div v-else class="message-list">
    <article v-for="(message, index) in rendered" :key="`${message.role}-${index}`" class="message" :class="message.role" @click="onMessageClick($event, index, message)">
      <div v-if="message.role === 'assistant'" class="message-label">TONGYU</div>
      <div v-if="message.role === 'assistant'" class="message-content markdown-content" v-html="message.html" />
      <div v-else class="message-content user-content" :class="{ 'is-editing': editingIndex === index }"><template v-if="editingIndex === index"><el-input v-model="editingContent" type="textarea" :autosize="{ minRows: 1, maxRows: 10 }" aria-label="编辑消息" @keydown="onEditKeydown($event, index)" /></template><template v-else><span v-if="message.local_source" class="message-source">{{ message.local_source.kind.toUpperCase() }} · {{ message.local_source.name }} · 第 {{ message.local_source.segment }} / {{ message.local_source.total_segments }} 段</span>{{ message.content }}</template></div>
      <div class="message-actions"><template v-if="message.role === 'user' && !sending"><template v-if="editingIndex === index"><el-button text size="small" @click.stop="saveEdit(index)">保存</el-button><el-button text size="small" @click.stop="cancelEdit">取消</el-button></template><el-button v-else class="message-edit" text size="small" @click.stop="startEdit(index, message.content)">编辑重发</el-button></template><template v-if="message.role === 'assistant' && !sending"><el-button class="message-retry" text size="small">重新生成{{ message.retry_count ? `（第 ${message.retry_count} 次）` : '' }}</el-button><el-button text size="small" :class="{ active: message.feedback === 1 }" data-feedback="up">赞</el-button><el-button text size="small" :class="{ active: message.feedback === -1 }" data-feedback="down">踩</el-button></template></div>
    </article>
  </div>
</template>
