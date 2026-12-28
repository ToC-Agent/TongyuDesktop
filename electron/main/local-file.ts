import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const helper = join(dirname(fileURLToPath(import.meta.url)), '../helper/approved_read.py')
const approved = new Set<string>()

function pythonExecutable() { return process.env.TONGYU_PYTHON?.trim() || 'python.exe' }

export function approveFile(path: string) { approved.add(path); return { path, approved: true } }
export function revokeFile(path: string) { approved.delete(path); return { path, revoked: true } }

export function readApprovedTextFile(path: string) {
  if (!approved.has(path)) throw new Error('文件未经过本次操作授权，请重新选择。')
  approved.delete(path)
  if (!existsSync(helper)) throw new Error('本地 Python helper 不存在。')
  return new Promise<{ content: string }>((resolve, reject) => {
    const child = spawn(pythonExecutable(), [helper], { windowsHide: true, stdio: 'pipe' })
    let output = ''; let error = ''
    const timer = setTimeout(() => { child.kill(); reject(new Error('本地文件读取超时。')) }, 8000)
    child.stdout.on('data', chunk => { output += chunk.toString() })
    child.stderr.on('data', chunk => { error += chunk.toString() })
    child.on('error', cause => { clearTimeout(timer); reject(new Error(`无法启动 Python helper：${cause.message}`)) })
    child.on('close', code => {
      clearTimeout(timer)
      if (code !== 0 && !output) return reject(new Error(error.trim() || 'Python helper 执行失败。'))
      try {
        const result = JSON.parse(output)
        if (!result.ok) reject(new Error(String(result.error || '读取文件失败。')))
        else resolve({ content: String(result.content || '') })
      } catch { reject(new Error('Python helper 返回格式异常。')) }
    })
    child.stdin.end(JSON.stringify({ path }))
  })
}
