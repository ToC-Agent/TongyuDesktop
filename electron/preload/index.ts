import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('tongyuDesktop', {
  getConfig: () => ipcRenderer.invoke('app:config'),
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  toggleMaximizeWindow: () => ipcRenderer.invoke('window:toggle-maximize'),
  isWindowMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  closeMainWindow: () => ipcRenderer.invoke('window:close-main'),
  onWindowState: (listener: (state: { maximized: boolean }) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, state: { maximized: boolean }) => listener(state)
    ipcRenderer.on('window:state', handler)
    return () => ipcRenderer.removeListener('window:state', handler)
  },
  openDesktopWindow: (type: 'model-config' | 'task-create', authToken: string) => ipcRenderer.invoke('window:open', { type, authToken }),
  getDesktopWindowContext: () => ipcRenderer.invoke('window:context'),
  setDesktopWindowDirty: (dirty: boolean) => ipcRenderer.invoke('window:set-dirty', dirty),
  closeDesktopWindow: () => ipcRenderer.invoke('window:close'),
  notifyDesktopWindowParent: (payload: unknown) => ipcRenderer.invoke('window:notify-parent', payload),
  onDesktopWindowEvent: (listener: (payload: unknown) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: unknown) => listener(payload)
    ipcRenderer.on('window:event', handler)
    return () => ipcRenderer.removeListener('window:event', handler)
  },
  tunnelStatus: () => ipcRenderer.invoke('tunnel:status'),
  startTunnel: (config: { host: string; port: number; username: string; knownHosts: string; localPort: number }) => ipcRenderer.invoke('tunnel:start', config),
  stopTunnel: () => ipcRenderer.invoke('tunnel:stop'),
  pickTextFile: () => ipcRenderer.invoke('local:pick-text-file'),
  pickAttachmentFile: () => ipcRenderer.invoke('local:pick-attachment-file'),
  readApprovedTextFile: (path: string) => ipcRenderer.invoke('local:read-approved-text-file', path),
  revokeFile: (path: string) => ipcRenderer.invoke('local:revoke-file', path),
  listWorkspaces: () => ipcRenderer.invoke('workspace:list'),
  pickWorkspace: () => ipcRenderer.invoke('workspace:pick'),
  removeWorkspace: (id: string) => ipcRenderer.invoke('workspace:remove', id),
  pickWorkspaceTextFile: (id: string) => ipcRenderer.invoke('workspace:pick-text-file', id),
  pickWorkspaceDocument: (id: string) => ipcRenderer.invoke('workspace:pick-document', id),
  pickWorkspaceAttachmentFile: (id: string) => ipcRenderer.invoke('workspace:pick-attachment-file', id),
  parseWorkspaceDocument: (path: string) => ipcRenderer.invoke('workspace:parse-document', path),
  revokeWorkspaceDocument: (path: string) => ipcRenderer.invoke('workspace:revoke-document', path),
  connectDevice: (config: { deviceId: string; deviceToken: string; wsPath: string }) => ipcRenderer.invoke('device:connect', config),
  disconnectDevice: (deviceId: string) => ipcRenderer.invoke('device:disconnect', deviceId),
  deviceStatus: (deviceId: string) => ipcRenderer.invoke('device:status', deviceId),
  brainRequest: (request: {
    method: string
    path: string
    token?: string
    body?: unknown
  }) => ipcRenderer.invoke('brain:request', request),
  brainStream: (request: {
    streamId: string
    path: string
    token?: string
    body?: unknown
  }, onEvent: (payload: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, message: { streamId: string; payload: unknown }) => {
      if (message.streamId === request.streamId) onEvent(message.payload)
    }
    ipcRenderer.on('brain:stream:event', listener)
    ipcRenderer.send('brain:stream:start', request)
    return () => ipcRenderer.removeListener('brain:stream:event', listener)
  },
  cancelBrainStream: (streamId: string) => ipcRenderer.send('brain:stream:cancel', streamId),
})
