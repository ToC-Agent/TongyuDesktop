<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { ComposerContextCategory, ComposerContextOption } from './ChatComposer.vue'

const props = withDefaults(defineProps<{
  category: ComposerContextCategory | null
  items: ComposerContextOption[]
  loading?: boolean
  error?: string
  hasMore?: boolean
}>(), { loading: false, error: '', hasMore: false })

const emit = defineEmits<{
  'update:category': [value: ComposerContextCategory | null]
  select: [value: ComposerContextOption]
  search: [value: string]
  retry: []
  'load-more': []
}>()

const query = ref('')
const renderLimit = ref(40)
let searchTimer: number | undefined
const categories: { id: ComposerContextCategory; label: string }[] = [
  { id: 'mode', label: '模式' },
  { id: 'expert', label: '专家' },
  { id: 'skill', label: '技能' },
  { id: 'connector', label: '连接器' },
]
const matchedItems = computed(() => {
  const text = query.value.trim().toLowerCase()
  return props.items.filter(item => item.category === props.category && (!text || `${item.label} ${item.description || ''}`.toLowerCase().includes(text)))
})
const visibleItems = computed(() => matchedItems.value.slice(0, renderLimit.value))
const selectedCategory = computed(() => categories.find(item => item.id === props.category))

function chooseCategory(category: ComposerContextCategory) {
  query.value = ''
  renderLimit.value = 40
  emit('update:category', category)
  emit('search', '')
}

function search() {
  renderLimit.value = 40
  window.clearTimeout(searchTimer)
  searchTimer = window.setTimeout(() => emit('search', query.value.trim()), 240)
}

function onScroll(event: Event) {
  if (props.loading || renderLimit.value >= matchedItems.value.length) return
  const target = event.currentTarget as HTMLElement
  if (target.scrollHeight - target.scrollTop - target.clientHeight < 48) {
    renderLimit.value += 40
    emit('load-more')
  }
}

watch(() => props.category, () => { query.value = ''; renderLimit.value = 40 })
</script>

<template>
  <div class="composer-picker-panel" :class="{ 'is-list': category }" role="dialog" aria-label="添加任务能力">
    <nav v-if="!category" class="composer-picker-panel__categories" aria-label="能力分类">
      <button
        v-for="item in categories"
        :key="item.id"
        type="button"
        class="composer-picker-panel__category"
        :class="{ 'is-active': item.id === category }"
        :aria-pressed="item.id === category"
        @click="chooseCategory(item.id)"
      >
        <strong>{{ item.label }}</strong>
        <span class="composer-picker-panel__arrow" aria-hidden="true">›</span>
      </button>
    </nav>

    <section v-else class="composer-picker-panel__results" aria-live="polite">
      <el-input v-model="query" clearable :placeholder="`搜索${selectedCategory?.label || ''}`" aria-label="搜索能力" @input="search" @clear="search" />
      <div v-if="error" class="composer-picker-panel__state">
        <el-alert :title="error" type="error" :closable="false" />
        <el-button size="small" @click="emit('retry')">重试</el-button>
      </div>
      <div v-else-if="loading && !visibleItems.length" class="composer-picker-panel__state"><el-skeleton :rows="4" animated /></div>
      <div v-else class="composer-picker-panel__list" @scroll.passive="onScroll">
        <button v-for="item in visibleItems" :key="item.id" type="button" class="composer-picker-panel__item" :disabled="item.disabled" @click="emit('select', item)">
          <span class="composer-picker-panel__item-copy"><strong>{{ item.label }}</strong><small>{{ item.description || '可用于下一次任务' }}</small></span>
          <span aria-hidden="true">＋</span>
        </button>
        <el-empty v-if="!visibleItems.length" description="没有匹配的选项" :image-size="42" />
        <div v-if="loading && visibleItems.length" class="composer-picker-panel__loading">正在加载…</div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.composer-picker-panel { box-sizing:border-box; width:184px; max-width:100%; overflow:hidden; background:var(--color-surface); color:var(--color-ink); }
.composer-picker-panel.is-list { display:flex; flex-direction:column; width:420px; max-width:100%; max-height:360px; }
.composer-picker-panel__categories { display:grid; box-sizing:border-box; gap:2px; width:100%; padding:4px; }
.composer-picker-panel__category { display:flex; align-items:center; justify-content:space-between; gap:12px; width:100%; min-height:38px; padding:7px 10px; border:0; border-radius:var(--ty-radius-md); background:transparent; color:var(--color-ink); text-align:left; cursor:pointer; }
.composer-picker-panel__category:hover,.composer-picker-panel__category.is-active { background:var(--color-control-hover); }
.composer-picker-panel__category strong,.composer-picker-panel__item strong,.composer-picker-panel__item small { display:block; }
.composer-picker-panel__category strong { font-size:var(--ty-font-size-300); font-weight:var(--ty-font-weight-medium); }
.composer-picker-panel__arrow { color:var(--color-muted); font-size:18px; line-height:1; }
.composer-picker-panel__results { display:flex; box-sizing:border-box; flex-direction:column; gap:6px; min-width:0; width:100%; padding:6px; }
.composer-picker-panel__list { box-sizing:border-box; min-height:0; width:100%; overflow:auto; }
.composer-picker-panel__item { display:flex; align-items:center; justify-content:space-between; gap:12px; width:100%; padding:10px 12px; border:0; border-radius:var(--ty-radius-md); background:transparent; color:var(--color-ink); text-align:left; cursor:pointer; }
.composer-picker-panel__item:hover:not(:disabled) { background:var(--color-control-hover); }
.composer-picker-panel__item:disabled { color:var(--color-subtle); cursor:not-allowed; }
.composer-picker-panel__item-copy { min-width:0; }
.composer-picker-panel__item strong { overflow:hidden; font-size:var(--ty-font-size-300); font-weight:var(--ty-font-weight-medium); text-overflow:ellipsis; white-space:nowrap; }
.composer-picker-panel__item small { overflow:hidden; margin-top:3px; color:var(--color-muted); font-size:var(--ty-font-size-200); text-overflow:ellipsis; white-space:nowrap; }
.composer-picker-panel__state { display:flex; flex:1; align-items:center; justify-content:center; flex-direction:column; gap:12px; color:var(--color-muted); }
.composer-picker-panel__loading { padding:8px; color:var(--color-muted); text-align:center; font-size:var(--ty-font-size-200); }
@media (max-width: 720px) { .composer-picker-panel.is-list { width:340px; } }
</style>
