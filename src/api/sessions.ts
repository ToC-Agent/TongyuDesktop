import { brainClient } from './client'
export const listSessions = () => brainClient.sessions()
export const createSession = (title: string) => brainClient.createSession(title)
export const getSession = (sessionId: string) => brainClient.sessionDetail(sessionId)
export const deleteSession = (sessionId: string) => brainClient.deleteSession(sessionId)
