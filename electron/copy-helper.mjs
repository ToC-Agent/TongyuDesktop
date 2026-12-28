import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const destination = join(root, '..', 'electron-dist', 'helper')
mkdirSync(destination, { recursive: true })
for (const name of ['approved_read.py', 'parse_document.py']) {
  copyFileSync(join(root, 'helper', name), join(destination, name))
}
