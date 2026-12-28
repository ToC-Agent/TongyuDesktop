import WebSocket from 'ws'
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs'
import { extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { listWorkspaces } from './workspace.js'

type DeviceConnection = { socket: WebSocket; deviceId: string; connectedAt: string }
const connections = new Map<string, DeviceConnection>()
const textExtensions = new Set(['.txt', '.md', '.csv', '.json', '.log', '.py', '.yaml', '.yml', '.xml', '.ini', '.toml'])

function workspacePath(workspaceId: string, requested: string) {
  const workspace = listWorkspaces().find(item => item.id === workspaceId)
  if (!workspace) throw new Error('工作区不存在。')
  if (!requested || isAbsolute(requested) || requested.includes('\0') || requested.replaceAll('\\', '/').split('/').includes('..')) throw new Error('文件路径必须是工作区内的相对路径。')
  const root = realpathSync(workspace.root)
  const candidate = resolve(root, requested)
  const actual = realpathSync(candidate)
  const rel = relative(root, actual)
  if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) throw new Error('文件不在已登记工作区内。')
  if (lstatSync(actual).isDirectory() || !textExtensions.has(extname(actual).toLowerCase())) throw new Error('只允许读取已支持的文本文件。')
  if (lstatSync(actual).size > 64 * 1024) throw new Error('文件超过 64 KiB 读取限制。')
  return actual
}

function result(socket: WebSocket, commandId: string, ok: boolean, output = '', error = '') {
  socket.send(JSON.stringify({ type: 'result', command_id: commandId, ok, output, error }))
}

async function execute(socket: WebSocket, message: unknown) {
  if (!message || typeof message !== 'object') return
  const command = message as Record<string, unknown>
  const commandId = typeof command.command_id === 'string' ? command.command_id : ''
  if (!commandId) return
  try {
    if (command.tool === 'workspace.list') {
      result(socket, commandId, true, JSON.stringify(listWorkspaces(), null, 2))
      return
    }
    if (command.tool === 'workspace.read_text' && typeof command.workspace_id === 'string' && typeof command.path === 'string') {
      const path = workspacePath(command.workspace_id, command.path)
      result(socket, commandId, true, readFileSync(path, 'utf8'))
      return
    }
    result(socket, commandId, false, '', '不支持的设备命令。')
  } catch (error) {
    result(socket, commandId, false, '', error instanceof Error ? error.message : '设备命令执行失败。')
  }
}

export function connectDevice(config: { deviceId: string; deviceToken: string; wsPath: string }, brainOrigin: string) {
  disconnectDevice(config.deviceId)
  const wsOrigin = brainOrigin.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:')
  const socket = new WebSocket(`${wsOrigin}${config.wsPath.startsWith('/') ? config.wsPath : `/${config.wsPath}`}`, { headers: { Authorization: `Bearer ${config.deviceToken}` }, maxPayload: 128 * 1024 })
  const connection: DeviceConnection = { socket, deviceId: config.deviceId, connectedAt: new Date().toISOString() }
  connections.set(config.deviceId, connection)
  socket.on('message', data => { try { void execute(socket, JSON.parse(data.toString())) } catch { /* malformed commands are ignored */ } })
  socket.on('close', () => { if (connections.get(config.deviceId)?.socket === socket) connections.delete(config.deviceId) })
  socket.on('error', () => { if (connections.get(config.deviceId)?.socket === socket) connections.delete(config.deviceId) })
  return { deviceId: config.deviceId, status: 'connecting' }
}

export function disconnectDevice(deviceId: string) { const connection = connections.get(deviceId); if (!connection) return { deviceId, status: 'idle' }; connections.delete(deviceId); connection.socket.close(); return { deviceId, status: 'disconnected' } }
export function deviceStatus(deviceId: string) { const connection = connections.get(deviceId); return { deviceId, status: connection ? (connection.socket.readyState === WebSocket.OPEN ? 'connected' : 'connecting') : 'idle', connectedAt: connection?.connectedAt || null } }
export function disconnectAllDevices() { for (const id of connections.keys()) disconnectDevice(id) }
