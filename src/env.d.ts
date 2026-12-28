export {}

type DesktopWorkspace = { id: string; name: string; root: string; createdAt: string }

declare global {
  interface Window {
    tongyuDesktop: {
      getConfig(): Promise<{ brainOrigin: string; tunnelBlocked: boolean; defaultKnownHosts: string }>
      minimizeWindow(): Promise<void>
      toggleMaximizeWindow(): Promise<boolean>
      isWindowMaximized(): Promise<boolean>
      closeMainWindow(): Promise<void>
      onWindowState(listener: (state: { maximized: boolean }) => void): () => void
      openDesktopWindow(type: 'model-config' | 'task-create', authToken: string): Promise<{ opened: boolean; focused: boolean }>
      getDesktopWindowContext(): Promise<{ type: 'model-config' | 'task-create'; authToken: string } | null>
      setDesktopWindowDirty(dirty: boolean): Promise<void>
      closeDesktopWindow(): Promise<boolean>
      notifyDesktopWindowParent(payload: unknown): Promise<boolean>
      onDesktopWindowEvent(listener: (payload: unknown) => void): () => void
      tunnelStatus(): Promise<{ status: 'idle' | 'connecting' | 'connected' | 'error'; localPort: number; message: string }>
      startTunnel(config: { host: string; port: number; username: string; knownHosts: string; localPort: number }): Promise<{ status: string; localPort: number; message: string }>
      stopTunnel(): Promise<{ status: string; localPort: number; message: string }>
      pickTextFile(): Promise<{ path: string; approved: boolean } | null>
      pickAttachmentFile(): Promise<{ path: string; approved: boolean; kind: string } | null>
      readApprovedTextFile(path: string): Promise<{ content: string }>
      revokeFile(path: string): Promise<{ path: string; revoked: boolean }>
      listWorkspaces(): Promise<DesktopWorkspace[]>
      pickWorkspace(): Promise<DesktopWorkspace | null>
      removeWorkspace(id: string): Promise<boolean>
      pickWorkspaceTextFile(id: string): Promise<{ path: string; approved: boolean } | null>
      pickWorkspaceDocument(id: string): Promise<{ path: string; approved: boolean } | null>
      pickWorkspaceAttachmentFile(id: string): Promise<{ path: string; approved: boolean; kind: 'text' | 'document' } | null>
      parseWorkspaceDocument(path: string): Promise<{ kind: string; content: string }>
      revokeWorkspaceDocument(path: string): Promise<{ path: string; revoked: boolean }>
      connectDevice(config: { deviceId: string; deviceToken: string; wsPath: string }): Promise<{ deviceId: string; status: string }>
      disconnectDevice(deviceId: string): Promise<{ deviceId: string; status: string }>
      deviceStatus(deviceId: string): Promise<{ deviceId: string; status: string; connectedAt: string | null }>
      brainRequest(request: {
        method: string
        path: string
        token?: string
        body?: unknown
      }): Promise<{ ok: boolean; status: number; data: unknown }>
      brainStream(request: {
        streamId: string
        path: string
        token?: string
        body?: unknown
      }, onEvent: (payload: unknown) => void): () => void
      cancelBrainStream(streamId: string): void
    }
  }
}
