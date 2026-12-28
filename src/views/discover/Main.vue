<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { brainClient } from '@/api/client'
import type { Capabilities } from '@/api/types'

const router = useRouter()
const loading = ref(true)
const error = ref('')
const capabilities = ref<Capabilities>({ experts: [], teams: [], skills: [], connectors: [] })
const cards = [
  { title: '定时任务', detail: '查看任务状态、执行记录和定时任务。', label: '打开定时任务', path: '/tasks', mark: 'T' },
  { title: '个人资料库', detail: '搜索和维护当前账号已授权的文本资料。', label: '打开资料库', path: '/library', mark: 'L' },
  { title: '本地工具', detail: '进入本地工作区、文件授权和设备联调页面。', label: '查看本地工具', path: '/settings', mark: 'W' },
  { title: '技能中心', detail: '浏览当前 Brain 账号可调用的技能与能力目录。', label: '浏览技能', path: '/experts?tab=skills', mark: 'S' },
]
onMounted(async () => { try { capabilities.value = await brainClient.capabilities() } catch (cause) { error.value = cause instanceof Error ? cause.message : '能力目录加载失败。' } finally { loading.value = false } })
</script>

<template>
  <section class="discover-page"><header class="domain-head"><div><span class="eyebrow">DISCOVER</span><h2>发现</h2><p>从任务、能力、资料和本地工具入口继续当前工作。</p></div></header><el-alert v-if="error" :title="error" type="warning" show-icon :closable="false" /><section class="discover-hero"><span class="eyebrow">TONGYU WORKSPACE</span><h3>把想法变成可执行的协作任务</h3><p>选择一个真实可用的入口。桌面端只展示 Brain 返回的能力，不会把未接入服务伪装成可用。</p><div class="discover-stats"><span><strong>{{ loading ? '—' : capabilities.experts.length }}</strong> 位专家</span><span><strong>{{ loading ? '—' : capabilities.skills.length }}</strong> 项技能</span><span><strong>{{ loading ? '—' : capabilities.connectors.length }}</strong> 个连接器</span></div></section><section class="discover-grid"><article v-for="card in cards" :key="card.path" class="discover-card"><span class="discover-card-mark">{{ card.mark }}</span><h3>{{ card.title }}</h3><p>{{ card.detail }}</p><el-button plain @click="router.push(card.path)">{{ card.label }}</el-button></article></section></section>
</template>
