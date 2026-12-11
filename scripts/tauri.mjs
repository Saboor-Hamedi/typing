/**
 * Cross-platform launcher for the Tauri CLI.
 *
 * Why this exists: some Windows machines have a second, older Rust toolchain
 * (e.g. from Chocolatey) earlier in PATH than the rustup shims. That makes
 * Cargo invoke the wrong `rustc`, which fails to compile Tauri. Prepending the
 * rustup shim directory guarantees the toolchain managed by rustup is used.
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const sep = process.platform === 'win32' ? ';' : ':'
const env = { ...process.env }
const pathKey = Object.keys(env).find((key) => key.toLowerCase() === 'path') ?? 'PATH'
const cargoBin = join(homedir(), '.cargo', 'bin')
const current = (env[pathKey] ?? '').split(sep).filter(Boolean)

if (existsSync(cargoBin)) {
  const nextPath = current.includes(cargoBin) ? current.join(sep) : [cargoBin, ...current].join(sep)
  env.PATH = nextPath
  env[pathKey] = nextPath

  const rustc = join(cargoBin, process.platform === 'win32' ? 'rustc.exe' : 'rustc')
  const rustdoc = join(cargoBin, process.platform === 'win32' ? 'rustdoc.exe' : 'rustdoc')
  if (existsSync(rustc)) env.RUSTC = rustc
  if (existsSync(rustdoc)) env.RUSTDOC = rustdoc
}

if (!env.RUSTUP_TOOLCHAIN) env.RUSTUP_TOOLCHAIN = 'stable'

const cli = join(process.cwd(), 'node_modules', '@tauri-apps', 'cli', 'tauri.js')
if (!existsSync(cli)) {
  console.error('Tauri CLI not found. Run `npm install` first.')
  process.exit(1)
}

const child = spawn(process.execPath, [cli, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env
})

child.on('error', (error) => {
  console.error(error)
  process.exit(1)
})
child.on('exit', (code) => process.exit(code ?? 0))
