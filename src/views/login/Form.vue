<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth.store'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const tongyuLogo = '/tongyu-logo.png'
const registering = ref(false)
const form = reactive({ username: '', password: '' })
const formRef = ref()
const rules = { username: [{ required: true, message: '请输入账号', trigger: 'blur' }], password: [{ required: true, message: '请输入密码', trigger: 'blur' }] }
const sessionExpired = route.query.reason === 'expired'
async function submit() {
  await formRef.value?.validate()
  try { if (registering.value) { await auth.register(form.username, form.password); ElMessage.success('注册并登录成功') } else { await auth.login(form.username, form.password); ElMessage.success('登录成功') }; await router.replace('/home') } catch { /* store exposes the actionable message */ }
}
</script>

<template>
  <div class="login-form-wrap">
    <div class="login-brand-row">
      <img class="login-brand-mark" :src="tongyuLogo" alt="Tongyu" />
      <h2>{{ registering ? '注册 Tongyu' : '登录 Tongyu' }}</h2>
    </div>
    <el-alert v-if="sessionExpired" title="登录会话已失效，请重新登录。" type="warning" :closable="false" show-icon class="login-alert" />
    <el-alert v-else-if="auth.error" :title="auth.error" type="error" :closable="false" show-icon class="login-alert" />
    <el-form ref="formRef" :model="form" :rules="rules" label-position="top" @submit.prevent="submit">
      <el-form-item label="账号" prop="username"><el-input v-model="form.username" size="large" autocomplete="username" placeholder="输入账号" /></el-form-item>
      <el-form-item label="密码" prop="password"><el-input v-model="form.password" size="large" type="password" show-password autocomplete="current-password" placeholder="输入密码" @keyup.enter="submit" /></el-form-item>
      <el-button class="login-button" type="primary" size="large" :loading="auth.busy" @click="submit">{{ registering ? '注册并进入工作台' : '进入工作台' }} <span>↗</span></el-button>
    </el-form>
    <el-button link class="login-switch" @click="registering = !registering">{{ registering ? '已有账号？返回登录' : '没有账号？注册新账号' }}</el-button>
    <p class="login-note">服务地址由桌面端配置提供，默认连接远程 Brain 服务。</p>
  </div>
</template>
