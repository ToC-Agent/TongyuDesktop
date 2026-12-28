import type { ChatSendOptions, ChatStreamEvent, HealthResponse, SessionDetail } from './types'

export class BrainRequestError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message)
    this.name = 'BrainRequestError'
  }
}

let token = ''
function notifyAuthExpired() { window.dispatchEvent(new CustomEvent('tongyu:auth-expired')) }

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: { ok: boolean; status: number; data: unknown }
  try {
    response = await window.tongyuDesktop.brainRequest({ method, path, body, token })
  } catch (cause) {
    throw new BrainRequestError(0, cause instanceof Error ? cause.message : 'Brain 请求无法发送。')
  }
  if (!response.ok) {
    if (response.status === 401) notifyAuthExpired()
    const detail = typeof response.data === 'object' && response.data !== null && 'detail' in response.data
      ? String(response.data.detail)
      : `Brain 请求失败（HTTP ${response.status}）`
    throw new BrainRequestError(response.status, detail)
  }
  return response.data as T
}

export const brainClient = {
  setToken(value: string) { token = value },
  getToken() { return token },
  clearToken() { token = '' },
  health: () => request<HealthResponse>('GET', '/api/health'),
  login: (username: string, password: string) => request<{ access_token: string }>('POST', '/api/auth/login', { username, password }),
  me: () => request<{ account_id: string; username: string }>('GET', '/api/auth/me'),
  logout: () => request<{ logged_out: boolean }>('POST', '/api/auth/logout'),
  sessions: () => request<{ items: import('./types').Session[] }>('GET', '/api/sessions'),
  createSession: (title: string) => request<{ session_id: string }>('POST', '/api/sessions', { title }),
  sessionDetail: (sessionId: string) => request<SessionDetail>('GET', `/api/sessions/${encodeURIComponent(sessionId)}`),
  deleteSession: (sessionId: string) => request<{ deleted: boolean }>('DELETE', `/api/sessions/${encodeURIComponent(sessionId)}`),
  experts: () => request<{ items: import('./types').Expert[] }>('GET', '/api/agents'),
  updateExpert: (id: string, body: { name: string; prompt: string; enabled: boolean }) => request<{ agent_id: string; updated: boolean }>('PUT', `/api/agents/${encodeURIComponent(id)}`, body),
  capabilities: () => request<import('./types').Capabilities>('GET', '/api/workbench/capabilities'),
  models: () => request<import('./types').ModelCatalog>('GET', '/api/v060/models'),
  chooseModel: (mode: string) => request<import('./types').ModelCatalog>('PUT', '/api/v060/models', { mode }),
  modelConfig: () => request<import('./types').ModelConfigResponse>('GET', '/api/v060/model-config'),
  saveModelConfig: (config: import('./types').ModelConfig) => request<import('./types').ModelConfigResponse>('PUT', '/api/v060/model-config', config),
  tasks: () => request<{ items: import('./types').TaskSummary[] }>('GET', '/api/tasks'),
  createTask: (instruction: string) => request<{ task_id: string; status: string }>('POST', '/api/tasks', { instruction }),
  taskDetail: (id: string) => request<import('./types').TaskDetail>('GET', `/api/tasks/${encodeURIComponent(id)}`),
  cancelTask: (id: string) => request<{ task_id: string; cancelled: boolean; status: string }>('POST', `/api/tasks/${encodeURIComponent(id)}/cancel`),
  pauseTask: (id: string) => request<{ task_id: string; status: string }>('POST', `/api/tasks/${encodeURIComponent(id)}/pause660`),
  resumeTask: (id: string, answer?: string) => request<{ task_id: string; status: string }>('POST', `/api/tasks/${encodeURIComponent(id)}/resume660`, { answer: answer || null }),
  taskContext: (id: string) => request<Record<string, unknown>>('GET', `/api/tasks/${encodeURIComponent(id)}/context660`),
  deleteTask: (id: string) => request<{ deleted: boolean }>('DELETE', `/api/tasks/${encodeURIComponent(id)}`),
  register: (username: string, password: string) => request<{ account_id: string; username: string }>('POST', '/api/auth/register', { username, password }),
  createJob: (body: { instruction: string; employee_id?: string; skill_id?: string; library_query?: string; team_id?: string }) => request<{ task_id: string; status: string }>('POST', '/api/workbench/jobs', body),
  schedules: () => request<{ items: import('./types').WorkbenchSchedule[] }>('GET', '/api/workbench/schedules'),
  createSchedule: (body: { instruction: string; delay_seconds: number; employee_id?: string; skill_id?: string; team_id?: string }) => request<{ id: string; status: string }>('POST', '/api/workbench/schedules', body),
  cancelSchedule: (id: string) => request<{ status: string }>('DELETE', `/api/workbench/schedules/${encodeURIComponent(id)}`),
  context: (sessionId: string) => request<import('./types').SessionContext>( 'GET', `/api/context660/sessions/${encodeURIComponent(sessionId)}`),
  saveContext: (sessionId: string, body: Record<string, unknown>) => request<Record<string, unknown>>('PUT', `/api/context660/sessions/${encodeURIComponent(sessionId)}`, body),
  memories: () => request<{ items: import('./types').MemoryItem[] }>('GET', '/api/context660/memories'),
  addMemory: (text: string, groupId?: string) => request<import('./types').MemoryItem>('POST', '/api/context660/memories', { text, group_id: groupId || null }),
  updateMemory: (id: string, text: string, groupId?: string) => request<import('./types').MemoryItem>('PUT', `/api/context660/memories/${encodeURIComponent(id)}`, { text, group_id: groupId || null }),
  deleteMemory: (id: string) => request<{ deleted: boolean }>('DELETE', `/api/context660/memories/${encodeURIComponent(id)}`),
  devices: () => request<{ items: import('./types').Device[] }>('GET', '/api/devices'),
  registerDevice: (name: string) => request<import('./types').RegisteredDevice>('POST', '/api/devices', { name }),
  deleteDevice: (id: string) => request<{ deleted: boolean }>('DELETE', `/api/devices/${encodeURIComponent(id)}`),
  dispatchDevice: (id: string, command: Record<string, unknown>) => request<Record<string, unknown>>('POST', `/api/devices/${encodeURIComponent(id)}/dispatch`, command),
  notes: (query = '') => request<{ items: import('./types').LibraryNote[] }>('GET', `/api/workbench/library${query ? `?q=${encodeURIComponent(query)}` : ''}`),
  createNote: (title: string, content: string) => request<{ id: string }>('POST', '/api/workbench/library', { title, content }),
  noteDetail: (id: string) => request<import('./types').LibraryNote>('GET', `/api/workbench/library/${encodeURIComponent(id)}`),
  deleteNote: (id: string) => request<{ deleted: boolean }>('DELETE', `/api/workbench/library/${encodeURIComponent(id)}`),
  traces: (taskId: string, afterId = 0) => request<{ items: import('./types').TraceEvent[] }>('GET', `/api/traces?task_id=${encodeURIComponent(taskId)}&after_id=${afterId}&limit=1000`),
  taskActivity: (taskId: string, afterId = 0) => request<import('./types').TaskActivity>('GET', `/api/tasks/${encodeURIComponent(taskId)}/activity608?after_id=${afterId}&limit=500`),
  librarySearch: (query: string) => request<{ items: import('./types').LibraryNote[] }>('GET', `/api/workbench/tools/library-search?q=${encodeURIComponent(query)}`),
  exportTraces: (taskId: string) => request<string>('GET', `/api/traces/export?task_id=${encodeURIComponent(taskId)}&limit=10000`),
  feedback: (requestId: string, rating: 1 | -1) => request<{ event_id: number }>('POST', '/api/feedback', { request_id: requestId, rating }),
  exportSession: (sessionId: string) => request<string>('GET', `/api/sessions/${encodeURIComponent(sessionId)}/export`),
  exportPersonalData: () => request<string>('GET', '/api/workbench/export'),
  streamChat(sessionId: string, message: string, onEvent: (event: ChatStreamEvent) => void, signal?: AbortSignal, options: ChatSendOptions = {}) {
    const streamId = crypto.randomUUID()
    return new Promise<void>((resolve, reject) => {
      let settled = false
      let abortHandler: (() => void) | undefined
      let removeStreamListener = () => {}
      const finish = (error?: Error) => {
        if (settled) return
        settled = true
        removeStreamListener()
        if (signal && abortHandler) signal.removeEventListener('abort', abortHandler)
        error ? reject(error) : resolve()
      }
      removeStreamListener = window.tongyuDesktop.brainStream({
        streamId,
        path: '/api/chat/stream',
        token,
        body: { session_id: sessionId, message, max_tokens: options.max_tokens, enable_thinking: options.enable_thinking === true },
      }, (payload) => {
        try {
          const event = payload as ChatStreamEvent
          if (event.type === 'done') {
            onEvent(event)
            finish()
          } else if (event.type === 'error') {
            onEvent(event)
            finish(new Error(event.message || 'Brain 生成失败。'))
          } else if (event.type === 'transport_error') {
            if (event.status === 401) notifyAuthExpired()
            finish(new BrainRequestError(event.status, typeof event.data === 'string' ? event.data : '流式请求失败。'))
          } else if (event.type === 'transport_closed') {
            finish(new Error('流式连接在完成前关闭。'))
          } else {
            onEvent(event)
          }
        } catch (cause) {
          finish(cause instanceof Error ? cause : new Error('流式事件处理失败。'))
        }
      })
      const abort = () => {
        window.tongyuDesktop.cancelBrainStream(streamId)
        finish(new DOMException('请求已取消', 'AbortError'))
      }
      abortHandler = abort
      if (signal) {
        if (signal.aborted) abort()
        else signal.addEventListener('abort', abort, { once: true })
      }
    })
  },
}
