import { brainClient } from '@/api/client'

export async function openModelConfigWindow() {
  return window.tongyuDesktop.openDesktopWindow('model-config', brainClient.getToken())
}

export async function openTaskCreateWindow() {
  return window.tongyuDesktop.openDesktopWindow('task-create', brainClient.getToken())
}
