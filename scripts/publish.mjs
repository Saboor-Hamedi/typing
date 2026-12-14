import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)
const watch = argv.includes('--watch')
const explicitKind = argv.find((arg) => !arg.startsWith('-'))
const kind = explicitKind ?? 'patch'

if (!['patch', 'minor', 'major'].includes(kind)) {
  console.error(`Unknown release type "${kind}". Use patch, minor, or major.`)
  process.exit(1)
}

// Drop any ambient CI tokens so `gh` falls back to keyring auth instead of a
// stale or invalid token inherited from the shell.
const env = { ...process.env }
for (const name of [['GH', 'TOKEN'].join('_'), ['GITHUB', 'TOKEN'].join('_')]) {
  delete env[name]
}

const capture = (command, args) =>
  execFileSync(command, args, {
    cwd: root,
    encoding: 'utf8',
    env,
    stdio: ['ignore', 'pipe', 'pipe']
  }).trim()

const run = (command, args) =>
  execFileSync(command, args, {
    cwd: root,
    env,
    stdio: 'inherit'
  })

const runNpm = (args) => {
  if (process.env.npm_execpath) {
    run(process.execPath, [process.env.npm_execpath, ...args])
    return
  }
  if (process.platform === 'win32') {
    run('cmd.exe', ['/d', '/s', '/c', 'npm', ...args])
    return
  }
  run('npm', args)
}

const ghAuthenticated = () => {
  try {
    execFileSync('gh', ['auth', 'status'], { cwd: root, env, stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

if (!ghAuthenticated()) {
  console.error('GitHub CLI is not authenticated. Run `gh auth login` first.')
  process.exit(1)
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function bumpVersion(version, type) {
  const [major, minor, patch] = version.split('.').map(Number)
  if (type === 'major') return `${major + 1}.0.0`
  if (type === 'minor') return `${major}.${minor + 1}.0`
  return `${major}.${minor}.${patch + 1}`
}

function replaceVersion(file, next) {
  const target = path.join(root, file)
  const source = fs.readFileSync(target, 'utf8')
  const updated = source.replace(/^version = "[^"]+"/m, `version = "${next}"`)
  if (updated === source) throw new Error(`Could not update version in ${file}`)
  fs.writeFileSync(target, updated)
}

function updateCargoLock(next) {
  const file = path.join(root, 'src-tauri/Cargo.lock')
  const source = fs.readFileSync(file, 'utf8')
  const updated = source.replace(
    /(\[\[package\]\]\r?\nname = "typingzone"\r?\nversion = ")[^"]+("\r?\n)/,
    `$1${next}$2`
  )
  if (updated === source) throw new Error('Could not update src-tauri/Cargo.lock')
  fs.writeFileSync(file, updated)
}
const status = capture('git', ['status', '--porcelain'])
if (status) {
  console.error('Working tree is not clean. Commit or stash changes before publishing.')
  console.error(status)
  process.exit(1)
}

const branch = capture('git', ['rev-parse', '--abbrev-ref', 'HEAD'])
if (!branch || branch === 'HEAD') {
  console.error('Publish from a branch, not a detached HEAD.')
  process.exit(1)
}

const tagExists = (name) => {
  try {
    capture('git', ['rev-parse', '--verify', `refs/tags/${name}`])
    return true
  } catch {
    return false
  }
}

const pkgPath = path.join(root, 'package.json')
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
// Use package.json directly as the main version whenever its tag hasn't been
// released yet and no explicit bump kind (patch/minor/major) was passed.
const next =
  !explicitKind && !tagExists(`v${pkg.version}`) ? pkg.version : bumpVersion(pkg.version, kind)
const tag = `v${next}`

if (tagExists(tag)) {
  console.error(`Tag ${tag} already exists.`)
  process.exit(1)
}

console.log(`\nPublishing TypingZone ${tag} from ${branch}\n`)

pkg.version = next
fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`)

const lockPath = path.join(root, 'package-lock.json')
const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'))
lock.version = next
if (lock.packages?.['']) lock.packages[''].version = next
fs.writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`)

const tauriPath = path.join(root, 'src-tauri/tauri.conf.json')
const tauri = JSON.parse(fs.readFileSync(tauriPath, 'utf8'))
tauri.version = next
fs.writeFileSync(tauriPath, `${JSON.stringify(tauri, null, 2)}\n`)

replaceVersion('src-tauri/Cargo.toml', next)
updateCargoLock(next)

const readmePath = path.join(root, 'README.md')
const readme = fs.readFileSync(readmePath, 'utf8')
fs.writeFileSync(readmePath, readme.replace(/version-\d+\.\d+\.\d+-blue/, `version-${next}-blue`))

// Format all touched version files with Prettier so CI's format:check always passes.
console.log('Formatting release files...')
runNpm([
  'exec',
  '--',
  'prettier',
  '--write',
  'package.json',
  'README.md',
  'src-tauri/tauri.conf.json'
])

console.log('Running pre-release verification (typecheck, tests, format, build)...')
runNpm(['run', 'typecheck'])
runNpm(['test'])
runNpm(['run', 'format:check'])
runNpm(['run', 'build'])

const files = [
  'package.json',
  'package-lock.json',
  'README.md',
  'src-tauri/Cargo.toml',
  'src-tauri/Cargo.lock',
  'src-tauri/tauri.conf.json'
]
run('git', ['add', ...files])
run('git', ['commit', '-m', `chore: release ${tag}`])
run('git', ['push', 'origin', branch])
run('git', ['tag', tag])
run('git', ['push', 'origin', tag])

// GitHub Actions owns the build from here. Resolve the run URL with a short
// bounded lookup, then hand the terminal back. The previous version polled
// `gh run view` for up to an hour, which pinned the terminal open for no
// benefit -- the workflow keeps running whether or not anyone is watching.
const repo = capture('git', ['remote', 'get-url', 'origin'])
  .replace(/^git@github\.com:/, '')
  .replace(/^https:\/\/github\.com\//, '')
  .replace(/\.git$/, '')

let workflowRun = null
for (let attempt = 0; attempt < 6; attempt += 1) {
  try {
    const runs = JSON.parse(
      capture('gh', [
        'run',
        'list',
        '--workflow',
        'release.yml',
        '--limit',
        '20',
        '--json',
        'databaseId,headBranch,status,conclusion,url'
      ])
    )
    workflowRun = runs.find((item) => item.headBranch === tag)
  } catch {
    workflowRun = null
  }
  if (workflowRun) break
  await sleep(5000)
}

const runUrl = workflowRun?.url ?? `https://github.com/${repo}/actions/workflows/release.yml`
const releasePageUrl = `https://github.com/${repo}/releases/tag/${tag}`

console.log('\n============================================================')
console.log(`  TypingZone ${tag} — Push & Release Triggered`)
console.log('============================================================')
console.log(`  Branch:   ${branch}`)
console.log(`  Tag:      ${tag}`)
console.log(`  Checks:   typecheck, unit tests, prettier, build (PASSED)`)
console.log(`  Actions:  ${runUrl}`)
console.log(`  Release:  ${releasePageUrl}`)
console.log('============================================================')

if (!watch) {
  console.log('\nAll pushed and done. GitHub Actions is building Windows,')
  console.log('macOS (arm64 + x64), and Linux bundles in parallel.')
  console.log('Tip: run `npm run publish -- --watch` to follow live progress.\n')
  process.exit(0)
}

if (!workflowRun) {
  console.error(`\nCould not resolve the workflow run for ${tag}. Open ${runUrl}`)
  process.exit(1)
}

console.log(`\nWatching ${workflowRun.url} (Ctrl+C detaches; the build continues)`)

let result = null
for (let attempt = 0; attempt < 360; attempt += 1) {
  try {
    const view = JSON.parse(
      capture('gh', [
        'run',
        'view',
        String(workflowRun.databaseId),
        '--json',
        'status,conclusion,url'
      ])
    )
    if (view.status === 'completed') {
      result = view
      break
    }
  } catch {
    result = null
  }
  await sleep(10000)
}

if (!result) {
  console.error(`Release ${tag} did not finish in time. Open ${workflowRun.url} for details.`)
  process.exit(1)
}

if (result.conclusion !== 'success') {
  console.error(`Release ${tag} failed. Open ${workflowRun.url} for details.`)
  process.exit(1)
}

const releaseUrl = capture('gh', ['release', 'view', tag, '--json', 'url', '--jq', '.url'])
console.log(`\nPublished ${tag}: ${releaseUrl}`)
