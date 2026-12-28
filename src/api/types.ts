export interface HealthResponse {
  service: string
  version: string
  status: string
  model?: string
  authentication?: string
}

export interface Identity {
  account_id: string
  username: string
}

export interface AuthResponse extends Identity {
  access_token: string
}

export interface Session {
  id: string
  title: string
  turns: number
  created_at?: string
  updated_at?: string
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  request_id?: string
  feedback?: 1 | -1 | 0
  retry_count?: number
  local_source?: { id: string; name: string; kind: string; segment: number; total_segments: number }
}

export interface SessionDetail extends Session {
  session_id: string
  messages: ChatMessage[]
  truncated?: boolean
}
export interface ChatSendOptions {
  enable_thinking?: boolean
  max_tokens?: number
}

export interface Expert {
  id: string
  name: string
  prompt: string
  enabled: boolean
  scope?: 'public' | 'private'
  catalog_version?: number
}

export interface TaskSummary { id: string; name?: string | null; title?: string | null; instruction?: string | null; status: string; created_at: string; updated_at: string }
export interface TaskStep { id: string; agent_id: string; instruction: string; status: string; result?: string | null; error?: string | null; depends_on?: string[] }
export interface TaskDetail { task_id: string; instruction: string; status: string; plan?: unknown; result?: string | null; error?: string | null; created_at: string; updated_at: string; steps: TaskStep[] }
export interface LibraryNote { id: string; title: string; content?: string; preview?: string; created_at: string }
export interface TraceEvent { id: number; timestamp: string; kind: string; status?: string | null; task_id?: string | null; agent_id?: string | null; details?: Record<string, unknown> }
export interface WorkbenchSchedule {
  id: string
  instruction: string
  employee_id?: string | null
  skill_id?: string | null
  library_query?: string | null
  team_id?: string | null
  due_at: number
  status: string
  task_id?: string | null
  error?: string | null
}
export interface MemoryItem { id: string; text: string; group_id?: string | null; created_at?: string }
export interface SessionContext {
  settings: { history?: boolean; recent_turns?: number; input_budget?: number; group_id?: string | null; project_sessions?: string[]; memories?: boolean }
  last_context?: Record<string, unknown> | null
}
export interface Device { id: string; name: string; created_at?: string; online?: boolean; ws_path?: string }
export interface RegisteredDevice { device_id: string; device_token: string; ws_path: string; protocol: number }
export interface Team { id: string; name: string; description?: string; members?: string[]; catalog_version?: number }
export interface Skill { id: string; name: string; description?: string }
export interface Capabilities { experts: Expert[]; teams: Team[]; skills: Skill[]; connectors: { id: string; name: string; status: string; description?: string }[] }
export interface BrainModel { id: string; model: string; protocol?: string; fallback?: string | null; thinking_levels?: string[]; scope?: 'shared' | 'private' | string; has_key?: boolean }
export interface ModelCatalog { items: BrainModel[]; selection: string; default: string; bindings?: Record<string, string> }
export interface CustomModelProvider { protocol: 'openai' | 'anthropic' | 'gemini' | string; base_url: string; model: string; api_key?: string; has_key?: boolean; clear_key?: boolean }
export interface ModelConfig { providers: Record<string, CustomModelProvider>; default: string; expert_bindings: Record<string, string>; fallback: Record<string, string> }
export interface ModelConfigResponse { config: ModelConfig; shared_models?: BrainModel[] }
export interface TaskActivity { items: TraceEvent[]; next_after_id?: number; has_more?: boolean }

export type ChatStreamEvent =
  | { type: 'start'; request_id: string; session_id: string | null; model?: string }
  | { type: 'delta'; text: string; request_id: string; session_id: string | null }
  | { type: 'usage'; usage: Record<string, unknown>; request_id: string; session_id: string | null }
  | { type: 'done'; answer?: string; finish_reason?: string; history_saved?: boolean; request_id: string; session_id: string | null }
  | { type: 'error'; message?: string; request_id?: string; session_id?: string | null }
  | { type: 'transport_error'; status: number; data: unknown }
  | { type: 'transport_closed' }
