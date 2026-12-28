<script setup lang="ts">
import { useThemeStore } from '@/stores/theme.store'
const theme = useThemeStore()
</script>

<template>
  <el-dropdown @command="theme.apply">
    <el-button text class="theme-button">{{ theme.isDark ? '深色' : '浅色' }}<span class="dropdown-caret">⌄</span></el-button>
    <template #dropdown><el-dropdown-menu><el-dropdown-item command="default">浅色主题</el-dropdown-item><el-dropdown-item command="dark">深色主题</el-dropdown-item></el-dropdown-menu></template>
  </el-dropdown>
</template>
