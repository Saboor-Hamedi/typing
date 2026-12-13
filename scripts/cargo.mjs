/**
 * Cross-platform launcher for Cargo.
 *
 * Why this exists: some Windows machines have a second, older Rust toolchain
 * (e.g. from Chocolatey) earlier in PATH than the rustup shims. That breaks the
 * build in two separate ways:
 *
 *   1. Cargo itself resolves to the wrong binary, so `+toolchain` and
 *      RUSTUP_TOOLCHAIN are ignored entirely.
 *   2. Even when the right cargo runs, build scripts (autocfg, via indexmap)
 *      shell out to `rustc` from PATH. If that is a different version than the
 *      cargo that invoked it, the probe fails silently and the crate compiles
 *      with the wrong cfg -- which is what produced the `schemars` /
 *      `indexmap` "struct takes 3 generic arguments" error.
 *
 * Prepending the rustup shim directory and pinning RUSTC/RUSTDOC guarantees the
 * same toolchain end to end.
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

// Tauri 2.13 requires rustc >= 1.92. Allow an override, but never silently
// fall back to a toolchain that cannot build the dependency graph.
if (!env.RUSTUP_TOOLCHAIN) env.RUSTUP_TOOLCHAIN = env.TZ_RUST_TOOLCHAIN || 'stable'

const cargo = join(cargoBin, process.platform === 'win32' ? 'cargo.exe' : 'cargo')
const bin = existsSync(cargo) ? cargo : 'cargo'

const child = spawn(bin, process.argv.slice(2), {
  stdio: 'inherit',
  env
})

child.on('error', (error) => {
  console.error(error)
  process.exit(1)
})
child.on('exit', (code) => process.exit(code ?? 0))
