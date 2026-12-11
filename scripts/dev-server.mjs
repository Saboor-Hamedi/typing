/**
 * Internal client dev server for `tauri dev`.
 *
 * The desktop app is the only supported target. This process exists solely so
 * the Tauri window can hot-reload; it is never meant to be opened in a browser.
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { freePort } from './lib/ports.mjs'

const port = 1420
if (!freePort(port)) process.exit(1)

const vite = join(process.cwd(), 'node_modules', 'vite', 'bin', 'vite.js')
if (!existsSync(vite)) {
  console.error('Vite is not installed. Run `npm install` first.')
  process.exit(1)
}

const child = spawn(process.execPath, [vite, '--port', String(port), '--strictPort'], {
  stdio: 'inherit',
  env: process.env
})

const stop = (signal) => {
  if (!child.killed) child.kill(signal)
}
process.on('SIGINT', () => stop('SIGINT'))
process.on('SIGTERM', () => stop('SIGTERM'))

child.on('error', (error) => {
  console.error(error)
  process.exit(1)
})
child.on('exit', (code) => process.exit(code ?? 0))
