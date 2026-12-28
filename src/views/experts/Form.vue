<script setup lang="ts">
import { reactive, watch } from 'vue'
import type { Expert } from '@/api/types'
const props = defineProps<{ model: Expert | null; saving?: boolean }>()
const emit = defineEmits<{ save: [value: Pick<Expert, 'id' | 'name' | 'prompt' | 'enabled'>]; cancel: [] }>()
const form = reactive({ id: '', name: '', prompt: '', enabled: true })
watch(() => props.model, (value) => { if (value) Object.assign(form, value) }, { immediate: true })
function submit() { emit('save', { ...form }) }
</script>
<template>
  <el-form label-position="top" @submit.prevent="submit">
    <el-form-item label="专家名称" required><el-input v-model="form.name" maxlength="100" show-word-limit /></el-form-item>
    <el-form-item label="工作指令" required><el-input v-model="form.prompt" class="expert-prompt-input" type="textarea" :rows="8" maxlength="8000" show-word-limit placeholder="描述专家应该如何分析和完成工作。" /></el-form-item>
    <el-form-item label="状态"><el-switch v-model="form.enabled" active-text="启用" inactive-text="停用" /></el-form-item>
    <div class="expert-form-actions"><el-button @click="emit('cancel')">取消</el-button><el-button type="primary" :loading="saving" :disabled="!form.name.trim() || !form.prompt.trim()" @click="submit">保存</el-button></div>
  </el-form>
</template>
