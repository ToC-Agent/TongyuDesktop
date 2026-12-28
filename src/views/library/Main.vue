<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useRoute, useRouter } from 'vue-router'
import { useLibraryStore } from '@/stores/library.store'
import { brainClient } from '@/api/client'
import type { LibraryNote } from '@/api/types'
import LibraryDetail from './Detail.vue'
import LocalArtifacts from './LocalArtifacts.vue'
import { formatDateTime } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const store = useLibraryStore()
const searchPreview = ref(false)
const previewItems = ref<LibraryNote[]>([])
const previewLoading = ref(false)
let searchTimer: number | undefined

function search() {
  window.clearTimeout(searchTimer)
  searchTimer = window.setTimeout(() => store.load(), 260)
}

async function previewSearch() {
  if (!store.query.trim()) return ElMessage.info('请输入检索关键词。')
  previewLoading.value = true
  try {
    previewItems.value = (await brainClient.librarySearch(store.query.trim())).items
    searchPreview.value = true
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '资料检索失败。')
  } finally {
    previewLoading.value = false
  }
}

function isArtifacts() { return route.query.view === 'artifacts' }
function isRecent() { return route.query.view === 'recent' }
function isDetail() { return typeof route.query.note === 'string' && Boolean(route.query.note) }
function openNote(note: LibraryNote) { void router.push({ path: '/library', query: { note: note.id } }) }
watch(() => store.query, search)
watch(() => route.query.note, value => {
  if (typeof value === 'string' && value) void store.open(value)
  else store.clearSelection()
}, { immediate: true })
onMounted(() => store.load())
</script>

<template>
  <section class="library-page">
    <section class="library-content">
        <template v-if="isArtifacts()">
          <LocalArtifacts @imported="store.load" />
        </template>
        <template v-else-if="isDetail()">
          <el-alert v-if="store.error" :title="store.error" type="error" show-icon closable @close="store.error = ''" />
          <LibraryDetail :note="store.selected" />
        </template>
        <template v-else>
          <div class="library-toolbar"><el-input v-model="store.query" clearable placeholder="搜索标题或内容" @keyup.enter="previewSearch" /><el-button @click="previewSearch" :loading="previewLoading">检索预览</el-button><span class="muted">{{ (isRecent() ? store.recentItems : store.items).length }} 条资料</span></div>
          <el-alert v-if="store.error" :title="store.error" type="error" show-icon closable @close="store.error = ''" />
          <div class="note-list">
            <el-skeleton v-if="store.loading" :rows="6" animated />
            <el-table v-else class="library-table" :data="isRecent() ? store.recentItems : store.items" size="small" row-key="id" @row-click="openNote">
              <el-table-column label="名称" prop="title" width="190" />
              <el-table-column label="资料内容" min-width="220">
                <template #default="{ row }">{{ row.preview || row.content || '暂无内容' }}</template>
              </el-table-column>
              <el-table-column label="创建时间" width="160" align="right">
                <template #default="{ row }">{{ formatDateTime(row.created_at) }}</template>
              </el-table-column>
              <template #empty><el-empty :description="isRecent() ? '还没有最近访问资料' : '资料库还是空的'" /></template>
            </el-table>
          </div>
        </template>
    </section>

    <el-dialog v-model="searchPreview" title="Brain 资料检索预览" width="620px" destroy-on-close><p class="muted">以下结果来自 Brain 的资料库工具接口，可用于确认任务检索范围。</p><div class="search-preview-list"><button v-for="note in previewItems" :key="note.id" class="note-row" @click="searchPreview = false; openNote(note)"><strong>{{ note.title }}</strong><small>{{ note.preview || '暂无摘要' }}</small></button><el-empty v-if="!previewItems.length" description="没有匹配资料" /></div></el-dialog>
  </section>
</template>
