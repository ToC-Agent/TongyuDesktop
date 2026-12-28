import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { brainClient } from '@/api/client'
import type { BrainModel } from '@/api/types'

export const useModelStore = defineStore('model', () => {
  const items = ref<BrainModel[]>([])
  const selection = ref('')
  const defaultModel = ref('')
  const loading = ref(false)
  const saving = ref(false)
  const error = ref('')
  const current = computed(() => items.value.find(item => item.id === selection.value) || items.value.find(item => item.id === defaultModel.value))

  async function load(force = false) {
    if (loading.value || (!force && items.value.length)) return
    loading.value = true
    error.value = ''
    try {
      const result = await brainClient.models()
      items.value = result.items || []
      selection.value = result.selection || 'auto'
      defaultModel.value = result.default || items.value[0]?.id || ''
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : '模型列表加载失败。'
    } finally { loading.value = false }
  }

  async function choose(id: string) {
    if (!id || saving.value) return
    saving.value = true
    error.value = ''
    try {
      const result = await brainClient.chooseModel(id)
      items.value = result.items || items.value
      selection.value = result.selection || id
      defaultModel.value = result.default || defaultModel.value
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : '模型选择失败。'
      throw cause
    } finally { saving.value = false }
  }

  return { items, selection, defaultModel, loading, saving, error, current, load, choose }
})
