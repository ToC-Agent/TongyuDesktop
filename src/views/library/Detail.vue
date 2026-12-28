<script setup lang="ts">
import { computed } from 'vue'
import DOMPurify from 'dompurify'
import { marked } from 'marked'
import type { LibraryNote } from '@/api/types'
const props = defineProps<{ note: LibraryNote | null }>()
type LibraryNoteWithFormat = LibraryNote & { format?: string; type?: string; mime_type?: string; content_type?: string }
const isMarkdown = computed(() => {
  if (!props.note) return false
  const note = props.note as LibraryNoteWithFormat
  const marker = `${note.format || ''} ${note.type || ''} ${note.mime_type || ''} ${note.content_type || ''} ${note.title}`.toLowerCase()
  return marker.includes('markdown') || marker.includes('text/markdown') || /\.(md|markdown)(?:$|\s)/.test(marker)
})
const renderedContent = computed(() => {
  if (!props.note?.content || !isMarkdown.value) return ''
  return DOMPurify.sanitize(marked.parse(props.note.content, { async: false }) as string)
})
</script>
<template><el-empty v-if="!props.note" description="选择一条资料查看详情" /><div v-else class="note-detail"><header><div><h2>{{ props.note.title }}</h2><small>{{ props.note.created_at }}</small></div></header><article v-if="isMarkdown" class="markdown-content" v-html="renderedContent" /><article v-else>{{ props.note.content }}</article></div></template>
