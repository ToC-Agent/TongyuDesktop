import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { appendFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'
import { startTunnel, stopTunnel, tunnelSnapshot, type TunnelConfig } from './tunnel.js'
import { approveFile, readApprovedTextFile, revokeFile } from './local-file.js'
import { approveDocument, parseApprovedDocument, revokeDocument } from './document-file.js'
import { listWorkspaces, pickAndAddWorkspace, pickAttachmentFromWorkspace, pickDocumentFromWorkspace, pickTextFileFromWorkspace, removeWorkspace } from './workspace.js'
import { connectDevice, deviceStatus, disconnectAllDevices, disconnectDevice } from './device.js'
import { closeDesktopWindow, getDesktopWindowContext, notifyDesktopWindowParent, openDesktopWindow, setDesktopWindowDirty } from './window-manager.js'

const currentDir = dirname(fileURLToPath(import.meta.url))
const documentFileExtensions = ['docx', 'xlsx', 'pdf']

const defaultBrainOrigin = 'http://192.168.100.202:18760'
const streams = new Map<string, AbortController>()
let activeTunnelOrigin = ''
let tunnelRequired = false
let runtimeLog = ''

function logRuntime(scope: string, value: unknown) {
  const message = value instanceof Error ? `${value.name}: ${value.message}\n${value.stack || ''}` : String(value)
  const line = `[${new Date().toISOString()}] ${scope} ${message}\n`
  console.error(line)
  if (!runtimeLog) return
  try { appendFileSync(runtimeLog, line, 'utf8') } catch { /* logging must not terminate the app */ }
}

function configuredBrainOrigin() {
  const configured = process.env.TONGYU_BRAIN_URL?.trim().replace(/\/$/, '')
  return configured || defaultBrainOrigin
}

function brainOrigin() {
  if (tunnelRequired) {
    if (!activeTunnelOrigin || tunnelSnapshot().status !== 'connected') throw new Error('SSH 隧道已断开，已阻止新的 Brain 请求。请恢复隧道或主动断开以使用远程地址。')
    return activeTunnelOrigin
  }
  return configuredBrainOrigin()
}

function validateBrainRequest(request: { method: string; path: string }) {
  const method = request.method.toUpperCase()
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(method)) throw new Error('不支持的 Brain 请求方法。')
  if (!request.path.startsWith('/api/') || request.path.includes('://') || request.path.includes('\\')) throw new Error('Brain 请求路径必须位于 /api/ 下。')
  return method
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#f4f7f8',
    title: 'Tongyu Desktop',
    icon: join(app.getAppPath(), app.isPackaged ? 'dist/tongyu-logo.png' : 'public/tongyu-logo.png'),
    autoHideMenuBar: true,
    frame: false,
    webPreferences: {
      preload: join(currentDir, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })
  window.setMenu(null)
  const sendWindowState = () => {
    if (!window.isDestroyed()) window.webContents.send('window:state', { maximized: window.isMaximized() })
  }
  window.on('maximize', sendWindowState)
  window.on('unmaximize', sendWindowState)
  window.webContents.on('render-process-gone', (_event, details) => logRuntime('renderer-process-gone', details))
  window.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => logRuntime('renderer-load-failed', { errorCode, errorDescription, validatedURL }))
  window.webContents.on('unresponsive', () => logRuntime('renderer-unresponsive', 'Renderer became unresponsive.'))

  if (!app.isPackaged) {
    void window.loadURL('http://127.0.0.1:5173')
    window.webContents.openDevTools({ mode: 'detach' })
  } else {
    void window.loadFile(join(currentDir, '../../dist/index.html'))
  }
  return window
}

ipcMain.handle('app:config', () => ({ brainOrigin: tunnelSnapshot().status === 'connected' && activeTunnelOrigin ? activeTunnelOrigin : configuredBrainOrigin(), tunnelBlocked: tunnelRequired && tunnelSnapshot().status !== 'connected', defaultKnownHosts: join(homedir(), '.ssh', 'known_hosts') }))
ipcMain.handle('window:open', (event, request: { type?: unknown; authToken?: unknown }) => {
  const parent = BrowserWindow.fromWebContents(event.sender)
  if (!parent) throw new Error('无法确定独立窗口的父窗口。')
  return openDesktopWindow({
    parent: parent.getParentWindow() || parent,
    type: request?.type,
    authToken: request?.authToken,
    currentDir,
    developmentUrl: app.isPackaged ? undefined : 'http://127.0.0.1:5173',
  })
})
ipcMain.handle('window:context', event => getDesktopWindowContext(event.sender.id))
ipcMain.handle('window:minimize', event => BrowserWindow.fromWebContents(event.sender)?.minimize())
ipcMain.handle('window:toggle-maximize', event => {
  const window = BrowserWindow.fromWebContents(event.sender)
  if (!window) return false
  if (window.isMaximized()) window.unmaximize()
  else window.maximize()
  return window.isMaximized()
})
ipcMain.handle('window:is-maximized', event => BrowserWindow.fromWebContents(event.sender)?.isMaximized() ?? false)
ipcMain.handle('window:close-main', event => BrowserWindow.fromWebContents(event.sender)?.close())
ipcMain.handle('window:set-dirty', (event, dirty: boolean) => setDesktopWindowDirty(event.sender.id, Boolean(dirty)))
ipcMain.handle('window:close', event => closeDesktopWindow(event.sender.id))
ipcMain.handle('window:notify-parent', (event, payload: unknown) => notifyDesktopWindowParent(event.sender.id, payload))
ipcMain.handle('tunnel:status', () => tunnelSnapshot())
ipcMain.handle('tunnel:stop', () => { activeTunnelOrigin = ''; tunnelRequired = false; return stopTunnel() })
ipcMain.handle('tunnel:start', async (_event, config: TunnelConfig) => {
  activeTunnelOrigin = ''; tunnelRequired = false
  try {
    const result = await startTunnel(config)
    activeTunnelOrigin = `http://127.0.0.1:${result.localPort}`
    tunnelRequired = true
    return result
  } catch (error) {
    activeTunnelOrigin = ''
    throw error
  }
})
ipcMain.handle('local:pick-text-file', async () => {
  const result = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: '文本文件', extensions: ['txt', 'md', 'csv', 'json', 'log', 'py', 'yaml', 'yml', 'xml', 'ini', 'toml'] }] })
  if (result.canceled || !result.filePaths[0]) return null
  return approveFile(result.filePaths[0])
})
ipcMain.handle('local:pick-attachment-file', async () => {
  const result = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: '可解析文件', extensions: ['txt', 'md', 'csv', 'json', 'log', 'py', 'yaml', 'yml', 'xml', 'ini', 'toml', 'docx', 'xlsx', 'pdf'] }] })
  if (result.canceled || !result.filePaths[0]) return null
  const path = result.filePaths[0]; const extension = path.split('.').pop()?.toLowerCase() || ''
  return ['docx', 'xlsx', 'pdf'].includes(extension) ? { ...approveDocument(path), kind: extension } : { ...approveFile(path), kind: 'text' }
})
ipcMain.handle('local:read-approved-text-file', async (_event, path: string) => readApprovedTextFile(path))
ipcMain.handle('local:revoke-file', (_event, path: string) => revokeFile(path))
ipcMain.handle('workspace:list', () => listWorkspaces())
ipcMain.handle('workspace:pick', () => pickAndAddWorkspace())
ipcMain.handle('workspace:remove', (_event, id: string) => removeWorkspace(id))
ipcMain.handle('workspace:pick-text-file', async (_event, id: string) => {
  const selected = await pickTextFileFromWorkspace(id)
  return selected ? approveFile(selected.path) : null
})
ipcMain.handle('workspace:pick-document', async (_event, id: string) => {
  const selected = await pickDocumentFromWorkspace(id)
  return selected ? approveDocument(selected.path) : null
})
ipcMain.handle('workspace:pick-attachment-file', async (_event, id: string) => {
  const selected = await pickAttachmentFromWorkspace(id)
  if (!selected) return null
  const extension = selected.path.split('.').pop()?.toLowerCase() || ''
  return documentFileExtensions.includes(extension) ? { ...approveDocument(selected.path), kind: 'document' } : { ...approveFile(selected.path), kind: 'text' }
})
ipcMain.handle('workspace:parse-document', async (_event, path: string) => parseApprovedDocument(path))
ipcMain.handle('workspace:revoke-document', (_event, path: string) => revokeDocument(path))
ipcMain.handle('device:connect', (_event, config: { deviceId: string; deviceToken: string; wsPath: string }) => connectDevice(config, brainOrigin()))
ipcMain.handle('device:disconnect', (_event, deviceId: string) => disconnectDevice(deviceId))
ipcMain.handle('device:status', (_event, deviceId: string) => deviceStatus(deviceId))

ipcMain.handle('brain:request', async (_event, request: {
  method: string
  path: string
  token?: string
  body?: unknown
}) => {
  const method = validateBrainRequest(request)
  const url = `${brainOrigin()}${request.path.startsWith('/') ? request.path : `/${request.path}`}`
  const response = await fetch(url, {
    method,
    headers: {
      Accept: 'application/json',
      ...(request.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(request.token ? { Authorization: `Bearer ${request.token}` } : {}),
    },
    body: request.body === undefined ? undefined : JSON.stringify(request.body),
  })
  const text = await response.text()
  let data: unknown = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  return { ok: response.ok, status: response.status, data }
})

ipcMain.on('brain:stream:start', async (event, request: {
  streamId: string
  path: string
  token?: string
  body?: unknown
}) => {
  const controller = new AbortController()
  streams.set(request.streamId, controller)
  const send = (payload: unknown) => {
    if (!event.sender.isDestroyed()) event.sender.send('brain:stream:event', { streamId: request.streamId, payload })
  }
  try {
    const url = `${brainOrigin()}${request.path.startsWith('/') ? request.path : `/${request.path}`}`
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'text/event-stream',
        'Content-Type': 'application/json',
        ...(request.token ? { Authorization: `Bearer ${request.token}` } : {}),
      },
      body: request.body === undefined ? undefined : JSON.stringify(request.body),
      signal: controller.signal,
    })
    if (!response.ok) {
      const text = await response.text()
      let data: unknown = null
      try { data = text ? JSON.parse(text) : null } catch { data = text }
      send({ type: 'transport_error', status: response.status, data })
      return
    }
    if (!response.body) {
      send({ type: 'transport_error', status: 502, data: 'Brain 未返回流式响应。' })
      return
    }
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let pending = ''
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      pending += decoder.decode(chunk.value, { stream: true })
      const lines = pending.split('\n')
      pending = lines.pop() || ''
      for (const line of lines) {
        if (!line.startsWith('data:')) continue
        try { send(JSON.parse(line.slice(5).trim())) } catch { send({ type: 'transport_error', status: 502, data: 'Brain 流式数据格式异常。' }) }
      }
    }
  } catch (error) {
    if (!controller.signal.aborted) send({ type: 'transport_error', status: 0, data: error instanceof Error ? error.message : '流式连接失败。' })
  } finally {
    streams.delete(request.streamId)
    send({ type: 'transport_closed' })
  }
})

ipcMain.on('brain:stream:cancel', (_event, streamId: string) => {
  streams.get(streamId)?.abort()
})

process.on('uncaughtException', error => logRuntime('main-uncaught-exception', error))
process.on('unhandledRejection', reason => logRuntime('main-unhandled-rejection', reason))

app.whenReady().then(() => {
  try {
    const logDir = app.getPath('logs')
    mkdirSync(logDir, { recursive: true })
    runtimeLog = join(logDir, 'tongyu-desktop-runtime.log')
    logRuntime('startup', { version: app.getVersion(), packaged: app.isPackaged })
  } catch (error) { logRuntime('log-init-failed', error) }
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  stopTunnel()
  disconnectAllDevices()
  if (process.platform !== 'darwin') app.quit()
})
