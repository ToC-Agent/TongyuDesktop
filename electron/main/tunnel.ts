import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { existsSync } from 'node:fs'
import net from 'node:net'

export type TunnelStatus = 'idle' | 'connecting' | 'connected' | 'error'
export interface TunnelConfig { host: string; port: number; username: string; knownHosts: string; localPort: number }
export interface TunnelSnapshot { status: TunnelStatus; localPort: number; message: string }

const allowedHost = /^[a-zA-Z0-9._-]+$/
let processHandle: ChildProcessWithoutNullStreams | null = null
let snapshot: TunnelSnapshot = { status: 'idle', localPort: 18762, message: '' }

function validate(config: TunnelConfig) {
  if (!allowedHost.test(config.host) || config.host.length > 253) throw new Error('SSH 主机名格式不正确。')
  if (!allowedHost.test(config.username) || config.username.length > 128) throw new Error('SSH 用户名格式不正确。')
  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) throw new Error('SSH 端口不正确。')
  if (!Number.isInteger(config.localPort) || config.localPort < 1024 || config.localPort > 65535) throw new Error('本地转发端口不正确。')
  if (!existsSync(config.knownHosts)) throw new Error('known_hosts 文件不存在，请先验证 SSH 主机密钥。')
}

function canConnect(port: number) {
  return new Promise<boolean>((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port })
    socket.setTimeout(800)
    socket.once('connect', () => { socket.destroy(); resolve(true) })
    socket.once('timeout', () => { socket.destroy(); resolve(false) })
    socket.once('error', () => resolve(false))
  })
}

async function waitForPort(port: number, process: ChildProcessWithoutNullStreams) {
  // Give ssh a chance to fail fast on an occupied local port before probing it.
  await new Promise(resolve => setTimeout(resolve, 250))
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (process.exitCode !== null) return false
    if (await canConnect(port)) return true
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  return false
}

export function tunnelSnapshot() { return { ...snapshot } }

export async function startTunnel(config: TunnelConfig) {
  stopTunnel()
  validate(config)
  snapshot = { status: 'connecting', localPort: config.localPort, message: '正在建立 SSH 转发…' }
  const args = [
    '-N', '-T',
    '-o', 'ExitOnForwardFailure=yes',
    '-o', 'StrictHostKeyChecking=yes',
    '-o', `UserKnownHostsFile=${config.knownHosts}`,
    '-L', `127.0.0.1:${config.localPort}:127.0.0.1:18760`,
    '-p', String(config.port),
    `${config.username}@${config.host}`,
  ]
  const child = spawn('ssh.exe', args, { windowsHide: true, stdio: 'pipe' })
  processHandle = child
  let stderr = ''
  child.stderr.on('data', (chunk: Buffer) => { stderr = `${stderr}${chunk.toString()}`.slice(-2000) })
  child.on('error', (error) => {
    if (processHandle === child) { processHandle = null; snapshot = { status: 'error', localPort: config.localPort, message: `无法启动 OpenSSH：${error.message}` } }
  })
  child.on('exit', (_code, signal) => {
    if (processHandle === child) { processHandle = null; if (snapshot.status === 'connected' || snapshot.status === 'connecting') snapshot = { status: 'error', localPort: config.localPort, message: stderr.trim() || `SSH 进程已结束（${signal || 'unknown'}）。` } }
  })
  const ready = await waitForPort(config.localPort, child)
  if (!ready) {
    const message = stderr.trim() || 'SSH 隧道未能监听本地端口。请确认 SSH 密钥、known_hosts 和远端权限。'
    child.kill()
    processHandle = null
    snapshot = { status: 'error', localPort: config.localPort, message }
    throw new Error(message)
  }
  snapshot = { status: 'connected', localPort: config.localPort, message: 'SSH 隧道已连接。' }
  return tunnelSnapshot()
}

export function stopTunnel() {
  if (processHandle) { processHandle.kill(); processHandle = null }
  snapshot = { status: 'idle', localPort: snapshot.localPort, message: 'SSH 隧道未连接。' }
  return tunnelSnapshot()
}
