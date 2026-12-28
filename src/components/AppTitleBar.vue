<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '@/stores/app.store'

defineProps<{ minimal?: boolean }>()

const router = useRouter()
const app = useAppStore()
const activeMenu = ref<string | null>(null)
const maximized = ref(false)
let removeWindowState: (() => void) | undefined

const menus = [
  { label: 'File', items: [{ label: 'New conversation', action: 'new-conversation' }, { separator: true }, { label: 'Close', action: 'close' }] },
  { label: 'Edit', items: [{ label: 'Undo', action: 'undo' }, { label: 'Redo', action: 'redo' }, { separator: true }, { label: 'Cut', action: 'cut' }, { label: 'Copy', action: 'copy' }, { label: 'Paste', action: 'paste' }] },
  { label: 'View', items: [{ label: 'Toggle sidebar', action: 'toggle-sidebar' }, { label: 'Search', action: 'search' }] },
  { label: 'Window', items: [{ label: 'Minimize', action: 'minimize' }, { label: 'Maximize / Restore', action: 'maximize' }, { separator: true }, { label: 'Close', action: 'close' }] },
  { label: 'Help', items: [{ label: 'About Tongyu Desktop', action: 'about' }] },
]

function toggleMenu(label: string) { activeMenu.value = activeMenu.value === label ? null : label }
function openSearch() {
  activeMenu.value = null
  window.dispatchEvent(new CustomEvent('tongyu:open-command-palette'))
}
function runAction(action?: string) {
  if (!action) return
  activeMenu.value = null
  if (action === 'new-conversation') void router.push('/home')
  else if (action === 'toggle-sidebar') app.sidebarCollapsed = !app.sidebarCollapsed
  else if (action === 'search') openSearch()
  else if (action === 'minimize') void window.tongyuDesktop.minimizeWindow()
  else if (action === 'maximize') void window.tongyuDesktop.toggleMaximizeWindow()
  else if (action === 'close') void window.tongyuDesktop.closeMainWindow()
  else if (['undo', 'redo', 'cut', 'copy', 'paste'].includes(action)) document.execCommand(action)
  else if (action === 'about') window.alert('Tongyu Desktop')
}
function onDocumentPointerDown(event: MouseEvent) {
  if (!(event.target as HTMLElement).closest('.app-titlebar-menu')) activeMenu.value = null
}
onMounted(async () => {
  maximized.value = await window.tongyuDesktop.isWindowMaximized()
  removeWindowState = window.tongyuDesktop.onWindowState(state => { maximized.value = state.maximized })
  document.addEventListener('mousedown', onDocumentPointerDown)
})
onUnmounted(() => {
  removeWindowState?.()
  document.removeEventListener('mousedown', onDocumentPointerDown)
})
</script>

<template>
  <header class="app-titlebar" aria-label="应用标题栏">
    <div v-if="!minimal" class="app-titlebar-actions">
      <button class="app-titlebar-icon" type="button" :aria-label="app.sidebarCollapsed ? '展开侧栏' : '收起侧栏'" :title="app.sidebarCollapsed ? '展开侧栏' : '收起侧栏'" @click="app.sidebarCollapsed = !app.sidebarCollapsed">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M9 5v14M13 9h4M13 12h4M13 15h4" /></svg>
      </button>
      <button class="app-titlebar-icon" type="button" aria-label="搜索（Ctrl K）" title="搜索（Ctrl K）" @click="openSearch">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
      </button>
      <nav class="app-titlebar-menu" aria-label="应用菜单">
        <div v-for="menu in menus" :key="menu.label" class="app-titlebar-menu-item">
          <button type="button" :aria-expanded="activeMenu === menu.label" @click="toggleMenu(menu.label)">{{ menu.label }}</button>
          <div v-if="activeMenu === menu.label" class="app-titlebar-dropdown" role="menu">
            <template v-for="(item, index) in menu.items" :key="`${menu.label}-${index}`">
              <div v-if="item.separator" class="app-titlebar-separator" role="separator" />
              <button v-else type="button" role="menuitem" @click="runAction(item.action)">{{ item.label }}</button>
            </template>
          </div>
        </div>
      </nav>
    </div>
    <div class="app-titlebar-spacer" />
    <div class="app-titlebar-actions">
      <div class="app-titlebar-window-controls" aria-label="窗口控制">
        <button type="button" aria-label="最小化" title="最小化" @click="runAction('minimize')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 18h14" /></svg></button>
        <button type="button" :aria-label="maximized ? '还原' : '最大化'" :title="maximized ? '还原' : '最大化'" @click="runAction('maximize')"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1" /></svg></button>
        <button class="is-close" type="button" aria-label="关闭" title="关闭" @click="runAction('close')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
      </div>
    </div>
  </header>
</template>
