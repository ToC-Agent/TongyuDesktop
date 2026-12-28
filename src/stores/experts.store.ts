import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { listExperts, updateExpert } from '@/api/experts'
import type { Expert } from '@/api/types'

export const useExpertsStore = defineStore('experts', () => {
  const items = ref<Expert[]>([])
  const loading = ref(false)
  const error = ref('')
  const query = ref('')
  const filtered = computed(() => {
    const text = query.value.trim().toLowerCase()
    return text ? items.value.filter(item => `${item.name} ${item.id} ${item.prompt}`.toLowerCase().includes(text)) : items.value
  })

  async function load() {
    loading.value = true
    error.value = ''
    try { items.value = (await listExperts()).items } catch (cause) { error.value = cause instanceof Error ? cause.message : '专家列表加载失败。' } finally { loading.value = false }
  }
  async function save(expert: Pick<Expert, 'id' | 'name' | 'prompt' | 'enabled'>) {
    await updateExpert(expert.id, { name: expert.name, prompt: expert.prompt, enabled: expert.enabled })
    const index = items.value.findIndex(item => item.id === expert.id)
    if (index >= 0) items.value[index] = { ...items.value[index], ...expert }
  }
  return { items, loading, error, query, filtered, load, save }
})
