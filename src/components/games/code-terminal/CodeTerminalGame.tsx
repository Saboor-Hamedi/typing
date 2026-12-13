/**
 * Terminal Breacher — Developer CLI & short command-line typing game.
 * Type real, clean developer commands (Git, SQL, Cargo, Node, Shell) to bring
 * cluster nodes online while a live log stream scrolls in a subtle terminal.
 */

import { useCallback, useRef, useState } from 'react'
import { CheckCircle2, Terminal } from 'lucide-react'
import { useGameEngine, type GameEngineActions } from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

interface LogEntry {
  id: number
  command: string
  status: string
}

const DEV_COMMANDS = [
  'git status --short',
  'npm run typecheck',
  'cargo test --release',
  'select id from users',
  'git commit -m fix',
  'docker compose up',
  'git pull --rebase',
  'sqlite3 app.db vacuum',
  'vite build --minify',
  'git log --oneline',
  'pnpm install --frozen',
  'cargo clippy --all',
  'git diff --staged',
  'node scripts/test.mjs',
  'update scores set ok',
  'git push origin main',
  'rm -rf dist cache',
  'tsc --noemit --watch'
]

export default function CodeTerminalGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('code-terminal')
  const [command, setCommand] = useState('')
  const [typed, setTyped] = useState(0)
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [timeRatio, setTimeRatio] = useState(1)
  const [missFlash, setMissFlash] = useState(false)

  const cmdRef = useRef('')
  const typedRef = useRef(0)
  const cursorRef = useRef(0)
  const timeLeftRef = useRef(9)
  const timeTotalRef = useRef(9)
  const logIdRef = useRef(1)

  const loadCommand = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const next = DEV_COMMANDS[cursorRef.current % DEV_COMMANDS.length]
    cursorRef.current += 1
    const duration = Math.max(4.5, 9.5 - (level - 1) * 0.35) + Math.max(0, next.length - 16) * 0.16

    cmdRef.current = next
    typedRef.current = 0
    timeLeftRef.current = duration
    timeTotalRef.current = duration

    setCommand(next)
    setTyped(0)
    setTimeRatio(1)
  }, [])

  const engine = useGameEngine({
    gameId: 'code-terminal',
    initialLives: 3,
    onReset: () => {
      cmdRef.current = ''
      typedRef.current = 0
      cursorRef.current = Math.floor(Math.random() * DEV_COMMANDS.length)
      setCommand('')
      setTyped(0)
      setLogs([])
      setTimeRatio(1)
      setMissFlash(false)
    },
    onStart: (actions) => loadCommand(actions),
    onTick: (dt, actions) => {
      if (!cmdRef.current) return
      timeLeftRef.current = Math.max(0, timeLeftRef.current - dt)
      setTimeRatio(timeLeftRef.current / Math.max(0.1, timeTotalRef.current))
      if (timeLeftRef.current <= 0) {
        const ended = actions.loseLife(1)
        if (!ended) loadCommand(actions)
      }
    },
    onKey: (char, actions) => {
      const current = cmdRef.current
      if (!current) return

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        setMissFlash(true)
        window.setTimeout(() => setMissFlash(false), 180)
        return
      }

      actions.registerHit()
      const nextTyped = typedRef.current + 1
      typedRef.current = nextTyped
      setTyped(nextTyped)

      if (nextTyped >= current.length) {
        const ratio = timeLeftRef.current / Math.max(0.1, timeTotalRef.current)
        actions.completeWord(current, Math.round(18 + ratio * 25))
        setLogs((prev) => [
          ...prev.slice(-5),
          { id: logIdRef.current++, command: current, status: `ok (${Math.round(ratio * 100)}%)` }
        ])
        loadCommand(actions)
      }
    }
  })

  const nodesOnline = engine.metrics.wordsCleared % 8

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Execute clean developer CLI commands before the timeout expires"
    >
      <div className="flex min-h-0 flex-1 flex-col justify-between p-5 sm:p-8">
        {/* Top Cluster Node Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line/65 bg-elevated/35 px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-medium text-sub">
            <Terminal size={14} className="text-accent" />
            <span>Cluster pipeline · Wave {engine.metrics.level}</span>
          </div>
          <div className="flex items-center gap-1.5">
            {Array.from({ length: 8 }).map((_, idx) => (
              <span
                key={idx}
                className={cn(
                  'h-2.5 w-6 rounded-full transition-colors duration-200',
                  idx < nodesOnline ? 'bg-accent' : 'bg-line/70'
                )}
              />
            ))}
          </div>
        </div>

        {/* Recent Executed Command Log */}
        <div className="my-4 flex flex-1 flex-col justify-end space-y-1.5 overflow-hidden font-mono text-xs">
          {logs.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between gap-4 rounded-lg border border-line/40 bg-bg/50 px-3.5 py-2 text-sub"
            >
              <span className="truncate">
                <span className="mr-2 text-accent">$</span>
                {entry.command}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-accent">
                <CheckCircle2 size={11} /> {entry.status}
              </span>
            </div>
          ))}
        </div>

        {/* Active Command Prompt */}
        <div
          className={cn(
            'rounded-2xl border p-5 font-mono transition-colors',
            missFlash
              ? 'border-error/70 bg-error/10'
              : 'border-line/75 bg-bg/75 shadow-[0_10px_28px_-14px_var(--c-shadow)]'
          )}
        >
          <div className="flex items-center gap-3 text-xl font-medium tracking-wide sm:text-2xl">
            <span className="select-none text-accent">$</span>
            <div className="min-w-0 flex-1 break-all">
              <span className="text-accent">{command.slice(0, typed)}</span>
              <span className="border-b-2 border-accent text-text">{command[typed] ?? ''}</span>
              <span className="text-sub/65">{command.slice(typed + 1)}</span>
            </div>
          </div>

          <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-elevated">
            <div
              className={cn(
                'h-full rounded-full transition-colors',
                timeRatio < 0.25 ? 'bg-error' : 'bg-accent'
              )}
              style={{ width: `${Math.max(0, Math.min(100, timeRatio * 100))}%` }}
            />
          </div>
        </div>
      </div>
    </GameShell>
  )
}
