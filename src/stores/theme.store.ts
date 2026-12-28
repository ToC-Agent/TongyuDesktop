import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

type ThemeName = 'default' | 'dark'
const storageKey = 'tongyu-desktop-theme'

export const useThemeStore = defineStore('theme', () => {
  const theme = ref<ThemeName>((localStorage.getItem(storageKey) as ThemeName) || 'default')
  const isDark = computed(() => theme.value === 'dark')
  function apply(value: ThemeName) {
    theme.value = value
    localStorage.setItem(storageKey, value)
    document.documentElement.dataset.theme = value
  }
  apply(theme.value)
  return { theme, isDark, apply }
})
