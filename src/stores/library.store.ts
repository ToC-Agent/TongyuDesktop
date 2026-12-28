import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { createNote, deleteNote, getNote, listNotes } from '@/api/library'
import type { LibraryNote } from '@/api/types'
export const useLibraryStore = defineStore('library', () => {
  const items = ref<LibraryNote[]>([]); const selected = ref<LibraryNote | null>(null); const query = ref(''); const loading = ref(false); const error = ref(''); const recentIds = ref<string[]>(JSON.parse(localStorage.getItem('tongyu.library.recent') || '[]'))
  const recentItems = computed(() => recentIds.value.map(id => items.value.find(item => item.id === id)).filter((item): item is LibraryNote => Boolean(item)))
  async function load() { loading.value = true; error.value = ''; try { items.value = (await listNotes(query.value)).items } catch (cause) { error.value = cause instanceof Error ? cause.message : '资料库加载失败。' } finally { loading.value = false } }
  async function open(id: string) { try { selected.value = await getNote(id); recentIds.value = [id, ...recentIds.value.filter(value => value !== id)].slice(0, 12); localStorage.setItem('tongyu.library.recent', JSON.stringify(recentIds.value)) } catch (cause) { error.value = cause instanceof Error ? cause.message : '资料详情加载失败。' } }
  async function add(title: string, content: string) { const result = await createNote(title, content); await load(); await open(result.id); return result.id }
  async function remove(id: string) { await deleteNote(id); selected.value = null; await load() }
  function clearSelection() { selected.value = null }
  function clearRecent() { recentIds.value = []; localStorage.removeItem('tongyu.library.recent') }
  return { items, selected, query, loading, error, recentItems, load, open, add, remove, clearRecent, clearSelection }
})
