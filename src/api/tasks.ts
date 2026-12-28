import { brainClient } from './client'
export const listTasks = () => brainClient.tasks()
export const createTask = (instruction: string) => brainClient.createTask(instruction)
export const getTask = (id: string) => brainClient.taskDetail(id)
export const cancelTask = (id: string) => brainClient.cancelTask(id)
export const deleteTask = (id: string) => brainClient.deleteTask(id)
