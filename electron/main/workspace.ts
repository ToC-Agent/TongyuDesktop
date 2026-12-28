import { app, dialog } from 'electron'
import { basename, dirname, isAbsolute, join, parse, relative, resolve, sep } from 'node:path'
import { randomUUID } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'

export interface Workspace {
  id: string
  name: string
  root: string
  createdAt: string
}

const workspaceFileName = 'workspaces.json'
function workspaceFilePath() {
  return join(app.getPath('userData'), workspaceFileName)
}

function hasReparsePoint(path: string) {
  const normalized = resolve(path)
  const root = parse(normalized).root
  let current = root
  while (true) {
    if (existsSync(current) && lstatSync(current).isSymbolicLink()) return true
    if (current.toLowerCase() === normalized.toLowerCase()) break
    const next = dirname(current)
    if (next === current) break
    current = next
    if (current.length < root.length) break
  }
  return false
}

function validateWorkspaceRoot(input: string) {
  if (!isAbsolute(input) || input.startsWith('\\\\') || (input.length > 2 && input.slice(2).includes(':'))) {
    throw new Error('工作区必须是本机绝对路径。')
  }
  if (process.platform === 'win32' && !/^[a-zA-Z]:\\/.test(input)) {
    throw new Error('工作区必须位于本机磁盘。')
  }
  if (!existsSync(input)) throw new Error('工作区文件夹不存在。')
  const stat = lstatSync(input)
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('工作区必须是普通文件夹，不能是符号链接。')
  if (hasReparsePoint(input)) throw new Error('工作区路径包含符号链接或重解析点。')
  return realpathSync(input)
}

function readWorkspaces(): Workspace[] {
  const path = workspaceFilePath()
  if (!existsSync(path)) return []
  try {
    const value = JSON.parse(readFileSync(path, 'utf8')) as unknown
    if (!Array.isArray(value)) return []
    return value.filter((item): item is Workspace => Boolean(item && typeof item === 'object' && typeof (item as Workspace).id === 'string' && typeof (item as Workspace).name === 'string' && typeof (item as Workspace).root === 'string' && typeof (item as Workspace).createdAt === 'string'))
  } catch {
    return []
  }
}

function writeWorkspaces(workspaces: Workspace[]) {
  const path = workspaceFilePath()
  mkdirSync(dirname(path), { recursive: true })
  const tempPath = `${path}.${process.pid}.tmp`
  writeFileSync(tempPath, `${JSON.stringify(workspaces, null, 2)}\n`, 'utf8')
  renameSync(tempPath, path)
}

export function listWorkspaces() {
  return readWorkspaces()
}

const textFileExtensions = ['txt', 'md', 'csv', 'json', 'log', 'py', 'yaml', 'yml', 'xml', 'ini', 'toml']

export async function pickTextFileFromWorkspace(id: string) {
  return pickFileFromWorkspace(id, '文本文件', textFileExtensions)
}

const documentExtensions = ['docx', 'xlsx', 'pdf']

export async function pickDocumentFromWorkspace(id: string) {
  return pickFileFromWorkspace(id, 'DOCX、XLSX 或 PDF 文档', documentExtensions)
}

export async function pickAttachmentFromWorkspace(id: string) {
  return pickFileFromWorkspace(id, '可解析文件', [...textFileExtensions, ...documentExtensions])
}

async function pickFileFromWorkspace(id: string, filterName: string, extensions: string[]) {
  const workspace = readWorkspaces().find((item) => item.id === id)
  if (!workspace) throw new Error('工作区不存在，请重新登记。')
  const root = validateWorkspaceRoot(workspace.root)
  const result = await dialog.showOpenDialog({
    title: `从“${workspace.name}”选择${filterName}`,
    defaultPath: root,
    properties: ['openFile'],
    filters: [{ name: filterName, extensions }],
  })
  if (result.canceled || !result.filePaths[0]) return null

  const selected = resolve(result.filePaths[0])
  const selectedRealPath = realpathSync(selected)
  const relativePath = relative(root, selectedRealPath)
  if (!relativePath || relativePath === '..' || relativePath.startsWith(`..${sep}`) || isAbsolute(relativePath)) {
    throw new Error('只能选择当前已登记工作区内的文件。')
  }
  return { path: selected }
}

export async function pickAndAddWorkspace() {
  const result = await dialog.showOpenDialog({
    title: '选择本地工作区',
    properties: ['openDirectory', 'createDirectory'],
  })
  if (result.canceled || !result.filePaths[0]) return null

  const root = validateWorkspaceRoot(result.filePaths[0])
  const workspaces = readWorkspaces()
  const existing = workspaces.find((workspace) => workspace.root.toLowerCase() === root.toLowerCase())
  if (existing) return existing

  const workspace: Workspace = {
    id: randomUUID(),
    name: basename(root) || root,
    root,
    createdAt: new Date().toISOString(),
  }
  writeWorkspaces([...workspaces, workspace])
  return workspace
}

export function removeWorkspace(id: string) {
  if (!id || typeof id !== 'string') return false
  const workspaces = readWorkspaces()
  const next = workspaces.filter((workspace) => workspace.id !== id)
  if (next.length === workspaces.length) return false
  writeWorkspaces(next)
  return true
}
