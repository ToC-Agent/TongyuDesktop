<script setup lang="ts">
import { reactive } from 'vue'
const props = defineProps<{ saving?: boolean }>()
const emit = defineEmits<{ save: [title: string, content: string]; cancel: [] }>()
const form = reactive({ title: '', content: '' })
function submit() { if (form.title.trim() && form.content.trim()) emit('save', form.title.trim(), form.content) }
</script>
<template><el-form label-position="top"><el-form-item label="标题" required><el-input v-model="form.title" maxlength="200" /></el-form-item><el-form-item label="内容" required><el-input v-model="form.content" type="textarea" :rows="12" maxlength="65536" show-word-limit placeholder="输入要让 Brain 检索的文本资料。" /></el-form-item><div class="expert-form-actions"><el-button @click="emit('cancel')">取消</el-button><el-button type="primary" :loading="props.saving" :disabled="!form.title.trim() || !form.content.trim()" @click="submit">保存资料</el-button></div></el-form></template>
