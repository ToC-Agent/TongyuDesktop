import { defineStore } from 'pinia'
import { ref } from 'vue'
type LocalAttachment = { id: string; name: string; kind: string; content: string; truncated?: boolean; segments: string[]; segmentIndex: number }
export const useAppStore = defineStore('app', () => {
  const sidebarCollapsed = ref(false)
  const localAttachment = ref<LocalAttachment | null>(null)
  const recentAttachments = ref<LocalAttachment[]>([])
  const sessionReferences = ref<Record<string, string[]>>({})
  function setLocalAttachment(attachment: { name: string; kind: string; content: string; truncated?: boolean }) {
    const maxChars = 100000
    const truncated = attachment.truncated || attachment.content.length > maxChars
    const content = attachment.content.slice(0, maxChars)
    const segmentSize = 30000
    const segments = content.match(new RegExp(`[\\s\\S]{1,${segmentSize}}`, 'g')) || ['']
    const item = { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, ...attachment, content: segments[0], segments, segmentIndex: 0, truncated }
    recentAttachments.value = [item, ...recentAttachments.value.filter(existing => existing.name !== item.name)].slice(0, 5)
    localAttachment.value = item
  }
  function selectLocalAttachmentSegment(index: number) {
    if (!localAttachment.value || index < 0 || index >= localAttachment.value.segments.length) return
    localAttachment.value.segmentIndex = index
    localAttachment.value.content = localAttachment.value.segments[index]
    const recent = recentAttachments.value.find(item => item.id === localAttachment.value?.id)
    if (recent) { recent.segmentIndex = index; recent.content = recent.segments[index] }
  }
  function attachRecentAttachment(id: string) {
    const item = recentAttachments.value.find(existing => existing.id === id)
    if (!item) return
    localAttachment.value = item
  }
  function removeRecentAttachment(id: string) {
    recentAttachments.value = recentAttachments.value.filter(item => item.id !== id)
    for (const sessionId of Object.keys(sessionReferences.value)) {
      sessionReferences.value[sessionId] = sessionReferences.value[sessionId].filter(referenceId => referenceId !== id)
    }
    if (localAttachment.value?.id === id) localAttachment.value = null
  }
  function recordSessionAttachment(sessionId: string, attachmentId: string) {
    if (!sessionId || !attachmentId) return
    const current = sessionReferences.value[sessionId] || []
    sessionReferences.value[sessionId] = [attachmentId, ...current.filter(id => id !== attachmentId)].slice(0, 5)
  }
  function restoreSessionAttachment(sessionId: string) {
    if (localAttachment.value) return
    const ids = sessionReferences.value[sessionId] || []
    const id = ids.find(referenceId => recentAttachments.value.some(item => item.id === referenceId))
    if (id) attachRecentAttachment(id)
  }
  function sessionAttachmentState(sessionId: string): 'none' | 'available' | 'missing' {
    const ids = sessionReferences.value[sessionId] || []
    if (!ids.length) return 'none'
    return ids.some(id => recentAttachments.value.some(item => item.id === id)) ? 'available' : 'missing'
  }
  function clearLocalAttachment() { localAttachment.value = null }
  function clearLocalContext() { localAttachment.value = null; recentAttachments.value = []; sessionReferences.value = {} }
  return { sidebarCollapsed, localAttachment, recentAttachments, sessionReferences, setLocalAttachment, selectLocalAttachmentSegment, attachRecentAttachment, removeRecentAttachment, recordSessionAttachment, restoreSessionAttachment, sessionAttachmentState, clearLocalAttachment, clearLocalContext }
})
