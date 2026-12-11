import { execSync } from 'node:child_process'

const isWindows = process.platform === 'win32'

function listeningPids(port) {
  try {
    if (isWindows) {
      const output = execSync('netstat -ano', { encoding: 'utf8' })
      const pids = new Set()
      for (const line of output.split(/\r?\n/)) {
        const cols = line.trim().split(/\s+/)
        if (cols.length < 5) continue
        if (!cols[0].toUpperCase().startsWith('TCP')) continue
        if (cols[3] !== 'LISTENING') continue
        if (cols[1].endsWith(`:${port}`)) pids.add(cols[4])
      }
      return [...pids]
    }
    const output = execSync(`lsof -ti tcp:${port}`, { encoding: 'utf8' })
    return output.split(/\s+/).filter(Boolean)
  } catch {
    return []
  }
}

function commandLine(pid) {
  if (!isWindows) return ''
  try {
    return execSync(
      `powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}').CommandLine"`,
      { encoding: 'utf8' }
    ).trim()
  } catch {
    return ''
  }
}

function belongsToProject(pid) {
  const cmd = commandLine(pid)
  if (!cmd) return true
  return /vite|typingzone|tauri|npm-cli/i.test(cmd)
}

function kill(pid) {
  try {
    if (isWindows) execSync(`taskkill /PID ${pid} /T /F`, { stdio: 'ignore' })
    else execSync(`kill -9 ${pid}`, { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

/**
 * Stops stale TypingZone/Vite listeners on a port.
 * Returns false when the port is held by an unrelated process we should not touch.
 */
export function freePort(port) {
  const pids = listeningPids(port)
  if (!pids.length) return true

  let blocked = false
  for (const pid of pids) {
    if (!belongsToProject(pid)) {
      console.error(
        `Port ${port} is used by PID ${pid}, which does not look like TypingZone. Stop it manually and retry.`
      )
      blocked = true
      continue
    }
    if (kill(pid)) console.log(`Freed port ${port} (stopped stale process ${pid}).`)
  }
  return !blocked
}
