import { BrowserWindow, dialog } from 'electron'
import { join } from 'node:path'

export type DesktopWindowType = 'model-config' | 'task-create'

type WindowContext = {
  type: DesktopWindowType
  authToken: string
}

type ManagedWindow = {
  key: string
  window: BrowserWindow
  parent: BrowserWindow
  context: WindowContext
  dirty: boolean
  allowClose: boolean
  prompting: boolean
}

const windowDefinitions: Record<DesktopWindowType, { title: string; width: number; height: number; minWidth: number; minHeight: number; modal: boolean; dirtyMessage: string }> = {
  'model-config': { title: '自定义模型配置 · Tongyu', width: 780, height: 760, minWidth: 640, minHeight: 560, modal: false, dirtyMessage: '模型配置尚未保存。' },
  'task-create': { title: '新建任务 · Tongyu', width: 720, height: 720, minWidth: 620, minHeight: 560, modal: true, dirtyMessage: '新建任务内容尚未提交。' },
}

const windowsByKey = new Map<string, ManagedWindow>()
const windowsByWebContents = new Map<number, ManagedWindow>()

function isDesktopWindowType(value: unknown): value is DesktopWindowType {
  return value === 'model-config' || value === 'task-create'
}

export function openDesktopWindow(options: {
  parent: BrowserWindow
  type: unknown
  authToken: unknown
  currentDir: string
  developmentUrl?: string
}) {
  if (!isDesktopWindowType(options.type)) throw new Error('不支持的独立窗口类型。')
  if (typeof options.authToken !== 'string' || !options.authToken || options.authToken.length > 16_384) throw new Error('登录会话不可用，请重新登录后再试。')

  const definition = windowDefinitions[options.type]
  const key = options.type
  const existing = windowsByKey.get(key)
  if (existing && !existing.window.isDestroyed()) {
    if (existing.context.authToken !== options.authToken) {
      if (existing.dirty) throw new Error('已有未保存的独立窗口，请先处理该窗口。')
      existing.context.authToken = options.authToken
      existing.window.webContents.reload()
    }
    if (existing.window.isMinimized()) existing.window.restore()
    existing.window.show()
    existing.window.focus()
    return { opened: false, focused: true }
  }

  const window = new BrowserWindow({
    width: definition.width,
    height: definition.height,
    minWidth: definition.minWidth,
    minHeight: definition.minHeight,
    parent: options.parent,
    modal: definition.modal,
    show: false,
    autoHideMenuBar: true,
    title: definition.title,
    backgroundColor: '#ffffff',
    webPreferences: {
      preload: join(options.currentDir, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  const entry: ManagedWindow = {
    key,
    window,
    parent: options.parent,
    context: { type: options.type, authToken: options.authToken },
    dirty: false,
    allowClose: false,
    prompting: false,
  }
  windowsByKey.set(key, entry)
  const webContentsId = window.webContents.id
  windowsByWebContents.set(webContentsId, entry)

  window.on('page-title-updated', event => event.preventDefault())
  window.once('ready-to-show', () => window.show())
  window.webContents.on('did-finish-load', () => { if (!window.isVisible()) window.show() })
  window.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    console.error('[desktop-window-load-failed]', { type: options.type, errorCode, errorDescription, validatedURL })
  })
  window.webContents.on('render-process-gone', (_event, details) => console.error('[desktop-window-renderer-gone]', { type: options.type, details }))
  window.on('close', event => {
    if (!entry.dirty || entry.allowClose || entry.prompting) return
    event.preventDefault()
    entry.prompting = true
    void dialog.showMessageBox(window, {
      type: 'warning',
      title: '放弃未保存的修改？',
      message: definition.dirtyMessage,
      detail: '关闭窗口会丢失本次修改。',
      buttons: ['继续编辑', '放弃修改'],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
    }).then(result => {
      entry.prompting = false
      if (result.response !== 1 || window.isDestroyed()) return
      entry.allowClose = true
      window.close()
    })
  })
  window.on('closed', () => {
    windowsByKey.delete(key)
    windowsByWebContents.delete(webContentsId)
  })

  const route = `/windows/${options.type}`
  if (options.developmentUrl) void window.loadURL(`${options.developmentUrl}/#${route}`)
  else void window.loadFile(join(options.currentDir, '../../dist/index.html'), { hash: route })

  return { opened: true, focused: false }
}

export function getDesktopWindowContext(webContentsId: number) {
  const entry = windowsByWebContents.get(webContentsId)
  if (!entry) return null
  return { ...entry.context }
}

export function setDesktopWindowDirty(webContentsId: number, dirty: boolean) {
  const entry = windowsByWebContents.get(webContentsId)
  if (!entry) throw new Error('当前页面不是受管理的独立窗口。')
  entry.dirty = dirty
}

export function closeDesktopWindow(webContentsId: number) {
  const entry = windowsByWebContents.get(webContentsId)
  if (!entry || entry.window.isDestroyed()) return false
  entry.window.close()
  return true
}

export function notifyDesktopWindowParent(webContentsId: number, payload: unknown) {
  const entry = windowsByWebContents.get(webContentsId)
  if (!entry || entry.parent.isDestroyed()) return false
  entry.parent.webContents.send('window:event', payload)
  return true
}
