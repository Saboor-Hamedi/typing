import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const kind = process.argv[2] ?? 'patch'

if (!['patch', 'minor', 'major'].includes(kind)) {
  console.error(`Unknown release type "${kind}". Use patch, minor, or major.`)
  process.exit(1)
}

const env = { ...process.env }
delete env.GH_TOKEN
delete env.GITHUB_TOKEN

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
  process.exit(1)
}

const branch = capture('git', ['rev-parse', '--abbrev-ref', 'HEAD'])
if (!branch || branch === 'HEAD') {
  console.error('Publish from a branch, not a detached HEAD.')
  process.exit(1)
}

const pkgPath = path.join(root, 'package.json')
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
const next = bumpVersion(pkg.version, kind)
const tag = `v${next}`

try {
  capture('git', ['rev-parse', '--verify', `refs/tags/${tag}`])
  console.error(`Tag ${tag} already exists.`)
  process.exit(1)
} catch {
  // Tag does not exist, which is expected.
}

console.log(`Publishing TypingZone ${tag} from ${branch}...`)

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

console.log('Running checks...')
runNpm(['run', 'typecheck'])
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

console.log(`Pushed ${tag}. Waiting for the Release workflow...`)

let workflowRun = null
for (let attempt = 0; attempt < 36; attempt += 1) {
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

if (!workflowRun) {
  console.error(`Could not find a workflow run for ${tag}. Check GitHub Actions.`)
  process.exit(1)
}

console.log(`Watching ${workflowRun.url}`)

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
console.log(`Published ${tag}: ${releaseUrl}`)
