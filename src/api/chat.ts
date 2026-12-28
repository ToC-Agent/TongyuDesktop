import { brainClient } from './client'
import type { ChatSendOptions, ChatStreamEvent } from './types'

export function streamChat(sessionId: string, message: string, onEvent: (event: ChatStreamEvent) => void, signal?: AbortSignal, options?: ChatSendOptions) {
  return brainClient.streamChat(sessionId, message, onEvent, signal, options)
}
