<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useExpertsStore } from '@/stores/experts.store'
import { brainClient } from '@/api/client'
import type { Capabilities, Expert } from '@/api/types'
import expertImage from '@/assets/capabilities/expert.png'
import teamImage from '@/assets/capabilities/team.png'
import skillImage from '@/assets/capabilities/skill.png'
import connectorImage from '@/assets/capabilities/connector.png'
import ExpertDetail from './Detail.vue'
import ExpertForm from './Form.vue'

type Category = 'experts' | 'skills' | 'connectors'
type ExpertTab = 'experts' | 'teams'

const store = useExpertsStore()
const route = useRoute()
const selected = ref<Expert | null>(null)
const dialogVisible = ref(false)
const saving = ref(false)
const enabledOnly = ref(false)
const detailVisible = ref(false)
const connectorDetailVisible = ref(false)
const selectedConnector = ref<Capabilities['connectors'][number] | null>(null)
const category = ref<Category>('experts')
const expertTab = ref<ExpertTab>('experts')
const capabilities = ref<Capabilities>({ experts: [], teams: [], skills: [], connectors: [] })
const connectorQuery = ref('')
const connectorStatus = ref('all')

const visibleExperts = computed(() => enabledOnly.value ? store.filtered.filter(item => item.enabled) : store.filtered)
const isMyExperts = computed(() => route.query.view === 'my')
const displayedExperts = computed(() => isMyExperts.value ? visibleExperts.value.filter(item => item.scope === 'private') : visibleExperts.value)
const visibleConnectors = computed(() => capabilities.value.connectors.filter(item => {
  const query = connectorQuery.value.trim().toLowerCase()
  return (!query || `${item.name} ${item.id} ${item.description || ''}`.toLowerCase().includes(query)) && (connectorStatus.value === 'all' || item.status === connectorStatus.value)
}))

const statusLabels: Record<string, string> = {
  available: '可用',
  approval_required: '需授权',
  not_implemented: '未接入',
}

function edit(expert: Expert) { selected.value = expert; dialogVisible.value = true }
function inspect(expert: Expert) { selected.value = expert; detailVisible.value = true }
function inspectConnector(connector: Capabilities['connectors'][number]) { selectedConnector.value = connector; connectorDetailVisible.value = true }
function connectorStatusLabel(status: string) { return statusLabels[status] || status }
function capabilityImage(type: 'expert' | 'team' | 'skill' | 'connector') {
  return { expert: expertImage, team: teamImage, skill: skillImage, connector: connectorImage }[type]
}
async function refresh() {
  try { await Promise.all([store.load(), brainClient.capabilities().then(value => { capabilities.value = value })]) } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '能力列表加载失败。') }
}
async function save(value: Pick<Expert, 'id' | 'name' | 'prompt' | 'enabled'>) {
  saving.value = true
  try { await store.save(value); selected.value = store.items.find(item => item.id === value.id) || null; dialogVisible.value = false; ElMessage.success('专家配置已保存。') } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '保存失败。') } finally { saving.value = false }
}

function syncCategoryFromRoute() {
  const requestedTab = typeof route.query.tab === 'string' ? route.query.tab : 'experts'
  category.value = isMyExperts.value ? 'experts' : requestedTab === 'skills' || requestedTab === 'connectors' ? requestedTab : 'experts'
  expertTab.value = requestedTab === 'teams' ? 'teams' : 'experts'
}
function handleCapabilityRefresh() { void refresh() }
watch(() => route.query.tab, syncCategoryFromRoute, { immediate: true })
onMounted(async () => { window.addEventListener('tongyu:refresh-capabilities', handleCapabilityRefresh); await refresh() })
onUnmounted(() => window.removeEventListener('tongyu:refresh-capabilities', handleCapabilityRefresh))
</script>

<template>
  <section class="experts-page capability-page">
    <template v-if="category === 'experts'">
      <div v-if="!isMyExperts" class="catalog-heading expert-catalog-heading">
        <el-tabs v-model="expertTab" class="expert-subtabs" aria-label="专家分类">
          <el-tab-pane label="专家" name="experts" />
          <el-tab-pane label="专家团" name="teams" />
        </el-tabs>
      </div>

      <template v-if="isMyExperts || expertTab === 'experts'">
        <div class="catalog-heading catalog-tools-row">
          <span class="catalog-count-label">共 {{ displayedExperts.length }} 位专家</span>
          <div class="experts-toolbar"><el-input v-model="store.query" clearable :placeholder="isMyExperts ? '搜索我的专家' : '搜索专家'" class="expert-search" /><el-checkbox v-model="enabledOnly">只看已启用</el-checkbox></div>
        </div>
        <el-alert v-if="store.error" :title="store.error" type="error" show-icon closable @close="store.error = ''" />
        <el-skeleton v-if="store.loading" :rows="6" animated />
        <div v-else class="expert-grid">
          <button v-for="expert in displayedExperts" :key="expert.id" type="button" class="expert-card" @click="inspect(expert)">
            <div class="capability-card-first-row"><img :src="capabilityImage('expert')" alt="专家" class="capability-card-image" /><h3>{{ expert.name }}</h3><el-tag size="small" :type="expert.enabled ? 'success' : 'info'" effect="plain">{{ expert.enabled ? '启用' : '停用' }}</el-tag></div>
            <p>{{ expert.prompt }}</p>
            <footer><span>{{ expert.scope === 'public' ? '公共' : '私人' }}</span><el-button class="expert-edit-button" text size="small" @click.stop="edit(expert)">编辑</el-button></footer>
          </button>
          <el-empty v-if="!displayedExperts.length" :description="isMyExperts ? '暂无我的专家' : '没有匹配的专家'" />
        </div>
      </template>

      <div v-else class="capability-grid">
        <article v-for="item in capabilities.teams" :key="item.id" class="capability-card">
          <div class="capability-card-first-row"><img :src="capabilityImage('team')" alt="专家团" class="capability-card-image" /><h3>{{ item.name }}</h3><el-tag size="small" type="success" effect="plain">可用</el-tag></div>
          <p>{{ item.description || `由 ${item.members?.length || 0} 位专家协作完成复杂任务。` }}</p>
        </article>
        <el-empty v-if="!capabilities.teams.length" description="Brain 暂无专家团" />
      </div>
    </template>

    <template v-else-if="category === 'skills'">
      <div class="catalog-heading catalog-tools-row"><span class="catalog-count-label">共 {{ capabilities.skills.length }} 项技能</span></div>
      <div class="capability-grid">
        <article v-for="item in capabilities.skills" :key="item.id" class="capability-card">
          <div class="capability-card-first-row"><img :src="capabilityImage('skill')" alt="技能" class="capability-card-image" /><h3>{{ item.name }}</h3><el-tag size="small" type="success" effect="plain">可用</el-tag></div>
          <p>{{ item.description || '可复用的工作技能。' }}</p>
        </article>
        <el-empty v-if="!capabilities.skills.length" description="Brain 暂无技能" />
      </div>
    </template>

    <template v-else>
      <div class="connector-toolbar"><el-input v-model="connectorQuery" clearable placeholder="搜索连接器" /><el-select v-model="connectorStatus" aria-label="连接器状态"><el-option label="全部状态" value="all" /><el-option label="可用" value="available" /><el-option label="需授权" value="approval_required" /><el-option label="未接入" value="not_implemented" /></el-select></div>
      <div class="capability-grid">
        <button v-for="item in visibleConnectors" :key="item.id" type="button" class="capability-card capability-card-button" @click="inspectConnector(item)">
          <div class="capability-card-first-row"><img :src="capabilityImage('connector')" alt="连接器" class="capability-card-image" /><h3>{{ item.name }}</h3><el-tag size="small" :type="item.status === 'available' ? 'success' : item.status === 'approval_required' ? 'warning' : 'info'" effect="plain">{{ connectorStatusLabel(item.status) }}</el-tag></div>
          <p>{{ item.description || '连接外部服务，为任务提供数据和操作能力。' }}</p>
        </button>
        <el-empty v-if="!visibleConnectors.length" description="没有匹配的连接器" />
      </div>
    </template>

    <el-dialog v-model="dialogVisible" :title="`编辑 · ${selected?.name || ''}`" width="560px" destroy-on-close><ExpertForm :model="selected" :saving="saving" @save="save" @cancel="dialogVisible = false" /></el-dialog>
    <el-drawer v-model="detailVisible" :title="selected?.name || '专家详情'" size="420px"><ExpertDetail :expert="selected" @edit="selected && edit(selected)" /></el-drawer>
    <el-drawer v-model="connectorDetailVisible" :title="selectedConnector?.name || '连接器详情'" size="420px"><div v-if="selectedConnector" class="connector-detail"><div class="connector-status-line"><span>当前状态</span><el-tag :type="selectedConnector.status === 'available' ? 'success' : selectedConnector.status === 'approval_required' ? 'warning' : 'info'">{{ connectorStatusLabel(selectedConnector.status) }}</el-tag></div><p>{{ selectedConnector.description || 'Brain 未返回连接器说明。' }}</p><el-alert title="桌面端只展示 Brain 返回的连接器能力" description="当前后端没有提供连接器授权、连接测试或配置修改接口，因此本页面不会伪造这些操作。" type="info" show-icon :closable="false" /></div></el-drawer>
  </section>
</template>
