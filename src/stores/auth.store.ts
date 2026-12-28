import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { brainClient, BrainRequestError } from '@/api/client'
import { login as loginRequest } from '@/api/auth'
import type { HealthResponse, Identity } from '@/api/types'

export const useAuthStore = defineStore('auth', () => {
  const identity = ref<Identity | null>(null)
  const health = ref<HealthResponse | null>(null)
  const busy = ref(false)
  const error = ref('')
  const isAuthenticated = computed(() => Boolean(identity.value))

  async function checkHealth() {
    health.value = await brainClient.health()
    return health.value
  }

  async function login(username: string, password: string) {
    busy.value = true
    error.value = ''
    try {
      await checkHealth()
      const result = await loginRequest(username, password)
      identity.value = result.identity
    } catch (cause) {
      error.value = cause instanceof BrainRequestError && cause.status === 401
        ? '账号或密码不正确。'
        : cause instanceof Error ? cause.message : '登录失败，请检查 Brain 服务。'
      throw cause
    } finally {
      busy.value = false
    }
  }
  async function register(username: string, password: string) {
    busy.value = true; error.value = ''
    try { await checkHealth(); await brainClient.register(username, password); await login(username, password) }
    catch (cause) { error.value = cause instanceof Error ? cause.message : '注册失败，请检查 Brain 服务。'; throw cause }
    finally { busy.value = false }
  }

  async function logout(notifyServer = true) {
    try { if (notifyServer && isAuthenticated.value) await brainClient.logout() } finally {
      brainClient.clearToken()
      identity.value = null
      health.value = null
    }
  }

  return { identity, health, busy, error, isAuthenticated, checkHealth, login, register, logout }
})
