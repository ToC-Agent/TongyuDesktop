<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useRoute, useRouter } from 'vue-router'
import { useLibraryStore } from '@/stores/library.store'
import LibraryForm from './Form.vue'

const router = useRouter()
const route = useRoute()
const props = defineProps<{ detail?: boolean }>()
const store = useLibraryStore()
const formVisible = ref(false)
const saving = ref(false)
const menuVisible = ref(false)
const isDetail = computed(() => props.detail ?? (typeof route.query.note === 'string' && Boolean(route.query.note)))

async function save(title: string, content: string) {
  saving.value = true
  try {
    const id = await store.add(title, content)
    formVisible.value = false
    await router.replace({ path: '/library', query: { note: id } })
    ElMessage.success('资料已保存。')
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '资料保存失败。')
  } finally {
    saving.value = false
  }
}

async function importText() {
  try {
    const picked = await window.tongyuDesktop.pickTextFile()
    if (!picked) return
    const result = await window.tongyuDesktop.readApprovedTextFile(picked.path)
    const title = picked.path.split(/[\\/]/).pop() || '本地文本'
    const id = await store.add(title, result.content)
    await router.replace({ path: '/library', query: { note: id } })
    ElMessage.success('文本已导入资料库。')
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '文本导入失败。')
  }
}

function choose(command: 'markdown' | 'text') {
  menuVisible.value = false
  if (command === 'markdown') formVisible.value = true
  else void importText()
}

async function copySelected() {
  if (!store.selected?.content) return
  try {
    await navigator.clipboard.writeText(store.selected.content)
    ElMessage.success('资料内容已复制。')
  } catch {
    ElMessage.error('无法访问剪贴板，请手动复制资料内容。')
  }
}

async function removeSelected() {
  if (!store.selected) return
  try {
    await ElMessageBox.confirm('删除后无法恢复这条资料。', '删除资料', { type: 'warning' })
    await store.remove(store.selected.id)
    await router.replace({ path: '/library' })
    ElMessage.success('资料已删除。')
  } catch (cause) {
    if (cause !== 'cancel' && cause !== 'close') ElMessage.error(cause instanceof Error ? cause.message : '资料删除失败。')
  }
}

function closeOnOutside(event: MouseEvent) {
  const target = event.target as HTMLElement | null
  if (!target?.closest('.library-create-popover') && !target?.closest('.library-create-trigger')) menuVisible.value = false
}
onMounted(() => document.addEventListener('mousedown', closeOnOutside))
onBeforeUnmount(() => document.removeEventListener('mousedown', closeOnOutside))
</script>

<template>
  <template v-if="isDetail">
    <el-tooltip content="复制内容" placement="bottom">
      <el-button class="library-header-icon" text aria-label="复制内容" @click="copySelected"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="11" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2" /></svg></el-button>
    </el-tooltip>
    <el-tooltip content="删除资料" placement="bottom">
      <el-button class="library-header-icon is-danger" text type="danger" aria-label="删除资料" @click="removeSelected"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 4h4l1 3H9l1-3ZM7 7l1 13h8l1-13M10 10v7M14 10v7" /></svg></el-button>
    </el-tooltip>
  </template>
  <template v-else>
    <el-popover v-model:visible="menuVisible" placement="bottom-end" :width="220" trigger="manual" popper-class="library-create-popover">
      <div class="library-create-menu" role="menu">
        <button type="button" role="menuitem" @click="choose('markdown')">Markdown / 文本文档</button>
        <button type="button" role="menuitem" @click="choose('text')">上传和导入文本</button>
      </div>
      <template #reference>
        <el-button class="library-create-trigger" type="primary" aria-label="新建资料" :aria-expanded="menuVisible" @click="menuVisible = !menuVisible">新建资料</el-button>
      </template>
    </el-popover>
  </template>
  <el-dialog v-model="formVisible" title="新增资料" width="580px" destroy-on-close>
    <LibraryForm :saving="saving" @save="save" @cancel="formVisible = false" />
  </el-dialog>
</template>
