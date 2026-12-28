<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { brainClient } from '@/api/client'
import type { MemoryItem } from '@/api/types'
const items = ref<MemoryItem[]>([]); const text = ref(''); const busy = ref(false)
async function load() { try { items.value = (await brainClient.memories()).items } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '记忆加载失败。') } }
async function add() { if (!text.value.trim()) return; busy.value = true; try { await brainClient.addMemory(text.value.trim()); text.value = ''; await load(); ElMessage.success('长期记忆已保存。') } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '记忆保存失败。') } finally { busy.value = false } }
async function remove(item: MemoryItem) { await ElMessageBox.confirm('删除后不可恢复。', '删除记忆', { type: 'warning' }); try { await brainClient.deleteMemory(item.id); await load() } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '删除失败。') } }
onMounted(load)
</script>
<template><section class="settings-card memory-card"><div class="settings-card-head"><div><span class="eyebrow">CONTEXT / MEMORY</span><h3>长期记忆</h3></div><el-button text @click="load">刷新</el-button></div><p class="muted">这些内容由当前 Brain 账号保存，聊天上下文是否使用由会话设置决定。</p><div class="memory-add"><el-input v-model="text" maxlength="2000" placeholder="例如：我偏好中文、结论先行的报告" @keyup.enter="add" /><el-button type="primary" :loading="busy" @click="add">保存</el-button></div><el-empty v-if="!items.length" description="暂无长期记忆" :image-size="55" /><div v-else class="memory-list"><div v-for="item in items" :key="item.id" class="memory-row"><span>{{ item.text }}</span><el-button text type="danger" @click="remove(item)">删除</el-button></div></div></section></template>
