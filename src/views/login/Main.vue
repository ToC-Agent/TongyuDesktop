<script setup lang="ts">
import LoginForm from './Form.vue'
import AppTitleBar from '@/components/AppTitleBar.vue'
</script>

<template>
  <div class="desktop-shell login-window-shell">
    <AppTitleBar minimal />
    <main class="login-page">
      <section class="login-panel"><LoginForm /></section>
    </main>
  </div>
</template>
