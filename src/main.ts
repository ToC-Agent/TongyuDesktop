import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './app/App.vue'
import router from './app/router'
import { useModelStore } from './stores/model.store'
import './styles/index.css'
import './styles/workbuddy-layout.css'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)
app.use(router)
window.tongyuDesktop.onDesktopWindowEvent(payload => {
  if (typeof payload === 'object' && payload !== null && 'type' in payload && payload.type === 'model-config-saved') void useModelStore(pinia).load(true)
})
app.config.errorHandler = (error, _instance, info) => {
  console.error('[tongyu-renderer-error]', info, error)
}
window.addEventListener('error', event => {
  console.error('[tongyu-window-error]', event.error || event.message)
})
window.addEventListener('unhandledrejection', event => {
  console.error('[tongyu-unhandled-rejection]', event.reason)
})
app.mount('#app')
