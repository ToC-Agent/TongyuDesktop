const origin = (process.env.TONGYU_BRAIN_URL || 'http://192.168.100.202:18760').replace(/\/$/, '')
const username = process.env.TONGYU_USERNAME
const password = process.env.TONGYU_PASSWORD

async function call(path, options = {}) {
  const response = await fetch(`${origin}${path}`, { ...options, headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) } })
  const text = await response.text()
  let data = text
  try { data = text ? JSON.parse(text) : null } catch { /* retain text */ }
  if (!response.ok) throw new Error(`${path} HTTP ${response.status}: ${typeof data === 'string' ? data : JSON.stringify(data)}`)
  return data
}

const health = await call('/api/health')
if (health.service !== 'Tongyu Brain' || health.status !== 'online') throw new Error('目标不是在线 Tongyu Brain。')
console.log(`health: PASS (${health.version}, ${health.model || 'model unknown'})`)

if (!username || !password) {
  console.log('auth: SKIP (set TONGYU_USERNAME and TONGYU_PASSWORD to run authenticated checks)')
  process.exit(0)
}

const login = await call('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) })
if (!login.access_token) throw new Error('登录响应缺少 access_token。')
const headers = { Authorization: `Bearer ${login.access_token}` }
const identity = await call('/api/auth/me', { headers })
const sessions = await call('/api/sessions', { headers })
const capabilities = await call('/api/workbench/capabilities', { headers })
console.log(`auth: PASS (${identity.username})`)
console.log(`sessions: PASS (${sessions.items?.length ?? 0} items)`)
console.log(`capabilities: PASS (${capabilities.experts?.length ?? 0} experts, ${capabilities.teams?.length ?? 0} teams, ${capabilities.skills?.length ?? 0} skills)`)
