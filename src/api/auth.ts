import { brainClient } from './client'
import type { AuthResponse, Identity } from './types'

export async function login(username: string, password: string): Promise<{ token: string; identity: Identity }> {
  const result = await brainClient.login(username, password) as AuthResponse
  brainClient.setToken(result.access_token)
  try {
    const identity = await brainClient.me()
    return { token: result.access_token, identity }
  } catch (error) {
    brainClient.clearToken()
    throw error
  }
}
