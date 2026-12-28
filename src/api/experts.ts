import { brainClient } from './client'
export const listExperts = () => brainClient.experts()
export const updateExpert = (id: string, body: { name: string; prompt: string; enabled: boolean }) => brainClient.updateExpert(id, body)
export const getCapabilities = () => brainClient.capabilities()
