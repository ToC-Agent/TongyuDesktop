import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const parser = join(dirname(fileURLToPath(import.meta.url)), '../helper/parse_document.py')
const approved = new Set<string>()

function pythonExecutable() { return process.env.TONGYU_PYTHON?.trim() || 'python.exe' }

export function approveDocument(path: string) { approved.add(path); return { path, approved: true } }
export function revokeDocument(path: string) { approved.delete(path); return { path, revoked: true } }

export function parseApprovedDocument(path: string) {
  if (!approved.has(path)) throw new Error('文档未经过本次操作授权，请重新选择。')
  approved.delete(path)
  if (!existsSync(parser)) throw new Error('本地文档解析 helper 不存在。')
  return new Promise<{ kind: string; content: string }>((resolve, reject) => {
    const child = spawn(pythonExecutable(), [parser], { windowsHide: true, stdio: 'pipe' })
    let output = ''; let error = ''
    const timer = setTimeout(() => { child.kill(); reject(new Error('本地文档解析超时。')) }, 30000)
    child.stdout.on('data', chunk => { output += chunk.toString() })
    child.stderr.on('data', chunk => { error += chunk.toString() })
    child.on('error', cause => { clearTimeout(timer); reject(new Error(`无法启动文档解析 helper：${cause.message}`)) })
    child.on('close', code => {
      clearTimeout(timer)
      if (code !== 0 && !output) return reject(new Error(error.trim() || '文档解析失败。'))
      try {
        const result = JSON.parse(output) as { ok: boolean; kind?: string; content?: string; error?: string }
        if (!result.ok) reject(new Error(String(result.error || '文档解析失败。')))
        else resolve({ kind: String(result.kind || ''), content: String(result.content || '') })
      } catch { reject(new Error('文档解析 helper 返回格式异常。')) }
    })
    child.stdin.end(JSON.stringify({ path }))
  })
}
