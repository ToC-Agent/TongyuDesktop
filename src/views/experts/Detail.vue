<script setup lang="ts">
import type { Expert } from '@/api/types'
defineProps<{ expert: Expert | null }>()
defineEmits<{ edit: [] }>()
</script>
<template>
  <div v-if="expert" class="expert-detail"><div class="expert-detail-meta"><el-tag :type="expert.enabled ? 'success' : 'info'" effect="plain">{{ expert.enabled ? '已启用' : '已停用' }}</el-tag><span>{{ expert.scope === 'public' ? '公共专家' : '私人专家' }}</span><span class="muted">ID · {{ expert.id }}</span></div><h2>{{ expert.name }}</h2><p class="expert-prompt">{{ expert.prompt }}</p><el-button type="primary" @click="$emit('edit')">编辑配置</el-button></div>
  <el-empty v-else description="选择一个专家查看详情" />
</template>
