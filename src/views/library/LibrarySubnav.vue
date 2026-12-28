<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { useLibraryStore } from '@/stores/library.store'

const route = useRoute()
const router = useRouter()
const store = useLibraryStore()

function active(view?: string) {
  return view ? route.query.view === view : !route.query.view
}

function go(view?: string) {
  void router.replace({ path: '/library', query: view ? { view } : {} })
  store.clearSelection()
}

</script>

<template>
  <aside class="library-section-nav library-workspace-nav" aria-label="资料库分区">
    <h2>资料库</h2>
    <section class="library-nav-group">
      <h3>我的资料</h3>
      <button type="button" class="library-nav-item" :class="{ active: active() }" :aria-current="active() ? 'page' : undefined" @click="go()"><span class="library-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5A2.5 2.5 0 0 0 17.5 16H4V5.5Zm0 10.5h13.5A2.5 2.5 0 0 1 20 18.5V21H6.5A2.5 2.5 0 0 1 4 18.5V16Z" /></svg></span><span>我的资料</span></button>
      <button type="button" class="library-nav-item" :class="{ active: active('recent') }" :aria-current="active('recent') ? 'page' : undefined" @click="go('recent')"><span class="library-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 7v5l3 2M20 12a8 8 0 1 1-2.34-5.66M20 4v7h-7" /></svg></span><span>最近访问</span></button>
      <button type="button" class="library-nav-item is-disabled" disabled><span class="library-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8 2a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 18a6 6 0 0 1 12 0v2H2v-2Zm10 2v-1a6 6 0 0 1 10 0v1h-10Z" /></svg></span><span>与我共享（待接入）</span></button>
      <button type="button" class="library-nav-item is-disabled" disabled><span class="library-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m12 3 2.8 5.7L21 9.6l-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z" /></svg></span><span>我的收藏（待接入）</span></button>
    </section>
    <section class="library-nav-group">
      <h3>本地内容</h3>
      <button type="button" class="library-nav-item" :class="{ active: active('artifacts') }" :aria-current="active('artifacts') ? 'page' : undefined" @click="go('artifacts')"><span class="library-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5h16v14H4V5Zm4 0v14M8 9h8M8 13h8" /></svg></span><span>本地产物</span></button>
    </section>
    <section class="library-nav-group library-nav-team">
      <h3>团队空间</h3>
      <p>授权共享功能待接入</p>
    </section>
  </aside>
</template>
