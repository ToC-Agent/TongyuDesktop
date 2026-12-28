<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
const props = defineProps<{ title: string; status?: string; breadcrumbs?: string[] }>()
const route = useRoute()
const router = useRouter()
const isMyExpertsPage = computed(() => route.path === '/experts' && route.query.view === 'my')
const isCapabilityPage = computed(() => route.path === '/experts' && !isMyExpertsPage.value)
const capabilityItems = [
  { key: 'experts', label: '专家', icon: 'M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-1a3 3 0 1 0 0-6m-7 9c-3.31 0-6 1.79-6 4v2h10v-2c0-2.21-1.69-4-4-4Zm7-1c3.31 0 6 1.79 6 4v2h-7' },
  { key: 'skills', label: '技能', icon: 'm12 3 2.1 5.9L20 11l-5.9 2.1L12 19l-2.1-5.9L4 11l5.9-2.1L12 3Z' },
  { key: 'connectors', label: '连接器', icon: 'M8 7h8v4H8zM4 13h8v4H4zM12 13h8v4h-8zM12 11v2' },
]
function capabilityActive(key: string) { return key === 'experts' ? !['skills', 'connectors'].includes(String(route.query.tab)) : route.query.tab === key }
function navigateCapability(key: string) { void router.replace({ path: '/experts', query: key === 'experts' ? {} : { tab: key } }) }
function backToExperts() { void router.replace('/experts') }
function refreshCapabilities() { window.dispatchEvent(new CustomEvent('tongyu:refresh-capabilities')) }
</script>

<template>
  <header class="app-header">
    <nav v-if="isMyExpertsPage" class="app-header-context my-experts-context" aria-label="我的专家">
      <button type="button" class="back-to-experts-button" aria-label="返回专家" @click="backToExperts"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg></button>
      <h1 aria-current="page">我的专家</h1>
    </nav>
    <nav v-else-if="isCapabilityPage" class="app-header-context capability-category-nav" aria-label="能力类型">
      <button v-for="item in capabilityItems" :key="item.key" type="button" class="capability-category-button" :class="{ active: capabilityActive(item.key) }" :aria-current="capabilityActive(item.key) ? 'page' : undefined" @click="navigateCapability(item.key)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="item.icon" /></svg><span>{{ item.label }}</span>
      </button>
    </nav>
    <nav v-else class="app-header-context" aria-label="面包屑">
      <slot name="context-leading" />
      <template v-if="props.breadcrumbs?.length">
        <template v-for="(item, index) in props.breadcrumbs" :key="`${item}-${index}`">
          <span v-if="index" class="app-header-breadcrumb-separator" aria-hidden="true">/</span>
          <span class="app-header-breadcrumb" :class="{ 'is-current': index === props.breadcrumbs.length - 1 }" :aria-current="index === props.breadcrumbs.length - 1 ? 'page' : undefined">{{ item }}</span>
        </template>
      </template>
      <h1 v-else aria-current="page"><el-tag v-if="props.status" class="app-header-status" size="small" effect="plain">{{ props.status }}</el-tag>{{ title }}</h1>
    </nav>
    <div class="header-actions">
      <slot v-if="isCapabilityPage || isMyExpertsPage" name="actions" />
      <el-tooltip v-if="isCapabilityPage || isMyExpertsPage" content="刷新列表" placement="top">
        <el-button class="refresh-icon-button" aria-label="刷新列表" @click="refreshCapabilities">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.34 5.66M20 4v7h-7" /></svg>
        </el-button>
      </el-tooltip>
      <slot v-if="!isCapabilityPage && !isMyExpertsPage" name="actions" />
    </div>
  </header>
</template>
