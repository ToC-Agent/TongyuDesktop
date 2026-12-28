import { brainClient } from './client'
export const listNotes = (query = '') => brainClient.notes(query)
export const createNote = (title: string, content: string) => brainClient.createNote(title, content)
export const getNote = (id: string) => brainClient.noteDetail(id)
export const deleteNote = (id: string) => brainClient.deleteNote(id)
