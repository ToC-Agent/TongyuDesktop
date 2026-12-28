<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
const router = useRouter()
const query = ref('')
const commands = [
  { label: '新建对话', detail: '开始一个新的对话', path: '/home', keywords: '对话 聊天 新建' },
  { label: '助理', detail: '打开会话与流式聊天', path: '/chat', keywords: '聊天 会话 助理' },
  { label: '定时任务', detail: '查看任务状态和执行记录', path: '/tasks', keywords: '定时 任务 轨迹 执行 运行' },
  { label: '资料库', detail: '搜索、创建和管理资料', path: '/library', keywords: '资料 文档 知识' },
  { label: '专家 · 技能 · 连接器', detail: '查看 Brain 当前能力', path: '/experts', keywords: '专家 技能 连接器' },
  { label: '设置', detail: '连接、模型、主题和本地工作区', path: '/settings', keywords: '设置 模型 SSH 工作区' },
]
const visible = computed(() => {
  const value = query.value.trim().toLowerCase()
  if (!value) return commands
  return commands.filter(item => `${item.label} ${item.detail} ${item.keywords}`.toLowerCase().includes(value))
})
function close() { emit('update:modelValue', false) }
function navigate(path: string) { close(); void router.push(path) }
watch(() => props.modelValue, open => { if (open) query.value = '' })
</script>

<template>
  <el-dialog :model-value="modelValue" width="560px" class="command-palette-dialog" :show-close="false" destroy-on-close @update:model-value="emit('update:modelValue', $event)">
    <div class="command-palette"><div class="command-palette-search"><el-input v-model="query" autofocus placeholder="搜索 Tongyu 功能…" /></div><div class="command-palette-list"><button v-for="item in visible" :key="item.path" type="button" class="command-palette-item" @click="navigate(item.path)"><span><strong>{{ item.label }}</strong><small>{{ item.detail }}</small></span><kbd>↵</kbd></button><el-empty v-if="!visible.length" description="没有匹配的功能" :image-size="48" /></div><footer>使用关键词搜索功能 <kbd>Ctrl K</kbd> 关闭或打开</footer></div>
  </el-dialog>
</template>
