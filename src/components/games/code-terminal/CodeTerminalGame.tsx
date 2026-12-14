/**
 * Cyber Siege — Live Global Network Defense Topology + Educational DevOps CLI.
 * Combines an animated Canvas 2D server defense radar map (with incoming DDoS
 * attack packets, counter-firewall pulses, and EMP waves) with real Git,
 * Docker/K8s, SQL, and Linux production commands & P1 Incident Hotfixes.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, BookOpen, CheckCircle2, Server, Terminal } from 'lucide-react'
import { fitCanvasToContainer, useGameEngine, type GameEngineActions } from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

type CommandTrack = 'all' | 'git' | 'docker' | 'sql' | 'shell'

interface DevCommand {
  track: Exclude<CommandTrack, 'all'>
  cmd: string
  lesson: string
  stdout: string
  incident?: boolean
}

interface LogEntry {
  id: number
  command: string
  stdout: string
  track: string
  incident?: boolean
}

interface CounterPulse {
  nodeIdx: number
  progress: number
  color: string
}

interface EmpRing {
  radius: number
  life: number
  maxLife: number
  color: string
}

const NODE_LABELS = ['AUTH', 'DB-01', 'API', 'EDGE', 'CACHE', 'K8S', 'QUEUE', 'CDN']

const DEV_COMMANDS: DevCommand[] = [
  {
    track: 'git',
    cmd: 'git status --short',
    lesson: 'Inspect modified and staged files in a compact one-line format',
    stdout: 'M src/server.ts  ?? migrations/004.sql'
  },
  {
    track: 'git',
    cmd: 'git pull --rebase',
    lesson: 'Replays your local commits cleanly on top of upstream changes',
    stdout: 'Successfully rebased and updated refs/heads/main.'
  },
  {
    track: 'git',
    cmd: 'git diff --staged',
    lesson: 'Reviews exact line changes queued for your next commit',
    stdout: '2 files changed, 18 insertions(+), 4 deletions(-)'
  },
  {
    track: 'git',
    cmd: 'git log --oneline -n 5',
    lesson: 'Lists the 5 most recent commits with short hashes',
    stdout: '01da274 release v2.0.6 · 8b3a11c harden parser'
  },
  {
    track: 'git',
    cmd: 'git switch -c feat/auth',
    lesson: 'Creates and switches to a new feature branch immediately',
    stdout: "Switched to a new branch 'feat/auth'"
  },
  {
    track: 'git',
    cmd: 'git stash push -m wip',
    lesson: 'Saves uncommitted work into a labeled temporary stash',
    stdout: 'Saved working directory and index state On main: wip'
  },
  {
    track: 'docker',
    cmd: 'docker compose up -d',
    lesson: 'Starts all services defined in compose.yml in background mode',
    stdout: 'Container api-1 Started · Container db-1 Healthy'
  },
  {
    track: 'docker',
    cmd: 'docker ps --format table',
    lesson: 'Displays running containers in a clean formatted table',
    stdout: 'api-gateway  Up 4h  0.0.0.0:3000->3000/tcp'
  },
  {
    track: 'docker',
    cmd: 'docker logs --tail 50 api',
    lesson: 'Streams the last 50 lines of logs from the api container',
    stdout: '[info] worker pool healthy · p99 latency 14ms'
  },
  {
    track: 'docker',
    cmd: 'docker system prune -f',
    lesson: 'Reclaims disk space from stopped containers and unused layers',
    stdout: 'Total reclaimed space: 1.42GB'
  },
  {
    track: 'docker',
    cmd: 'kubectl get pods -A',
    lesson: 'Lists Kubernetes pods across every namespace in the cluster',
    stdout: 'prod  web-7f8d9  1/1 Running  0 restarts'
  },
  {
    track: 'sql',
    cmd: 'select id, email from users',
    lesson: 'Queries specific columns rather than scanning every field with *',
    stdout: '124 rows returned in 3.2ms'
  },
  {
    track: 'sql',
    cmd: 'create index idx_user_id',
    lesson: 'Adds a B-tree index to accelerate frequent lookup queries',
    stdout: 'INDEX CREATED · query cost reduced 84%'
  },
  {
    track: 'sql',
    cmd: 'explain analyze select *',
    lesson: 'Profiles the real database execution plan and row timing',
    stdout: 'Index Scan using users_pkey (actual time=0.04..0.11ms)'
  },
  {
    track: 'sql',
    cmd: 'sqlite3 app.db vacuum',
    lesson: 'Rebuilds and compacts the SQLite file to reclaim unused pages',
    stdout: 'Database compacted · 4.1MB -> 2.8MB'
  },
  {
    track: 'sql',
    cmd: 'begin transaction isolation',
    lesson: 'Starts an atomic database transaction with explicit isolation',
    stdout: 'TX #4821 opened · repeatable read active'
  },
  {
    track: 'shell',
    cmd: 'npm run typecheck',
    lesson: 'Runs TypeScript static type validation across the workspace',
    stdout: 'tsc --noEmit exited with 0 errors'
  },
  {
    track: 'shell',
    cmd: 'cargo test --release',
    lesson: 'Executes Rust unit and integration tests with optimizations on',
    stdout: 'test result: ok. 42 passed; 0 failed'
  },
  {
    track: 'shell',
    cmd: 'curl -I https://api.local',
    lesson: 'Fetches only HTTP response headers to inspect status & caching',
    stdout: 'HTTP/2 200 OK · cache-control: max-age=3600'
  },
  {
    track: 'shell',
    cmd: 'lsof -i :3000',
    lesson: 'Identifies which local process is listening on TCP port 3000',
    stdout: 'node  4192  TCP *:3000 (LISTEN)'
  },
  {
    track: 'shell',
    cmd: 'vite build --minify',
    lesson: 'Bundles and minifies production assets for fast browser loads',
    stdout: 'dist/index.html built in 1.18s'
  }
]

const P1_INCIDENTS: DevCommand[] = [
  {
    track: 'git',
    cmd: 'git revert HEAD --no-edit',
    lesson: 'P1 HOTFIX: Safely rolls back a broken production commit without rewriting history',
    stdout: '[main 94f2e1a] Revert bad deploy · pipeline green',
    incident: true
  },
  {
    track: 'docker',
    cmd: 'kubectl rollout undo deploy/api',
    lesson:
      'P1 HOTFIX: Immediately reverts the Kubernetes deployment to its previous healthy revision',
    stdout: 'deployment.apps/api rolled back · 4/4 pods ready',
    incident: true
  },
  {
    track: 'sql',
    cmd: 'select pg_terminate_backend(42)',
    lesson: 'P1 HOTFIX: Terminates a runaway database lock blocking checkout writes',
    stdout: 'pg_terminate_backend = true · lock queue cleared',
    incident: true
  },
  {
    track: 'shell',
    cmd: 'systemctl reload nginx.service',
    lesson: 'P1 HOTFIX: Reloads edge reverse-proxy config with zero dropped client connections',
    stdout: 'nginx.service reloaded · 0 dropped requests',
    incident: true
  }
]

const TRACKS: { id: CommandTrack; label: string }[] = [
  { id: 'all', label: 'All DevOps' },
  { id: 'git', label: 'Git' },
  { id: 'docker', label: 'Docker & K8s' },
  { id: 'sql', label: 'SQL' },
  { id: 'shell', label: 'Node & Shell' }
]

export default function CodeTerminalGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('code-terminal')
  const mapCanvasRef = useRef<HTMLCanvasElement>(null)
  const [track, setTrack] = useState<CommandTrack>('all')
  const [activeItem, setActiveItem] = useState<DevCommand | null>(null)
  const [typed, setTyped] = useState(0)
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [timeRatio, setTimeRatio] = useState(1)
  const [timeLeftSec, setTimeLeftSec] = useState(10)
  const [missFlash, setMissFlash] = useState(false)

  const trackRef = useRef<CommandTrack>('all')
  const itemRef = useRef<DevCommand | null>(null)
  const typedRef = useRef(0)
  const cursorRef = useRef(0)
  const completedCountRef = useRef(0)
  const timeLeftRef = useRef(10)
  const timeTotalRef = useRef(10)
  const logIdRef = useRef(1)
  const timeRef = useRef(0)
  const breachFlashRef = useRef(0)
  const pulsesRef = useRef<CounterPulse[]>([])
  const ringsRef = useRef<EmpRing[]>([])

  const drawNetworkMap = useCallback(() => {
    const canvas = mapCanvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const t = timeRef.current
    const cx = width * 0.5
    const cy = height * 0.34
    const rx = Math.min(width * 0.34, 280)
    const ry = Math.min(height * 0.19, 86)
    const onlineCount = completedCountRef.current % 8
    const targetIdx = onlineCount
    const isIncident = Boolean(itemRef.current?.incident)
    const threatProgress = 1 - timeLeftRef.current / Math.max(0.1, timeTotalRef.current)

    // Deep radar ops backdrop
    const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, width * 0.65)
    bg.addColorStop(0, isIncident ? '#2a1215' : '#0b1c2c')
    bg.addColorStop(1, '#050914')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, width, height)

    // Tactical cyber grid lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)'
    ctx.lineWidth = 1
    for (let x = 24; x < width; x += 36) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
      ctx.stroke()
    }
    for (let y = 18; y < height; y += 28) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
      ctx.stroke()
    }

    // Concentric orbital radar ellipses + rotating scan sweep
    ctx.strokeStyle = isIncident ? 'rgba(245, 158, 11, 0.16)' : 'rgba(56, 189, 248, 0.14)'
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx * 0.55, ry * 0.55, 0, 0, Math.PI * 2)
    ctx.stroke()

    const sweepAngle = t * 1.35
    ctx.save()
    ctx.strokeStyle = isIncident ? 'rgba(245, 158, 11, 0.45)' : 'rgba(34, 211, 238, 0.42)'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + Math.cos(sweepAngle) * rx, cy + Math.sin(sweepAngle) * ry)
    ctx.stroke()
    ctx.restore()

    // Compute 8 satellite server positions
    const nodes = NODE_LABELS.map((label, i) => {
      const a = (Math.PI * 2 * i) / NODE_LABELS.length - Math.PI / 2
      return {
        label,
        x: cx + Math.cos(a) * rx,
        y: cy + Math.sin(a) * ry,
        online: i < onlineCount,
        underAttack: i === targetIdx
      }
    })

    // Fiber-optic conduits linking nodes to core & neighbors
    for (let i = 0; i < nodes.length; i += 1) {
      const n = nodes[i]
      ctx.strokeStyle = n.underAttack
        ? isIncident
          ? 'rgba(245, 158, 11, 0.55)'
          : 'rgba(244, 63, 94, 0.5)'
        : n.online
          ? 'rgba(34, 211, 238, 0.4)'
          : 'rgba(148, 163, 184, 0.18)'
      ctx.lineWidth = n.underAttack ? 2 : 1.2
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(n.x, n.y)
      ctx.stroke()

      // Incoming red/amber intrusion packet racing from attacked node -> core
      if (itemRef.current && (n.underAttack || (isIncident && i % 2 === 0))) {
        const px = n.x + (cx - n.x) * Math.min(0.95, threatProgress)
        const py = n.y + (cy - n.y) * Math.min(0.95, threatProgress)
        ctx.fillStyle = isIncident ? '#fbbf24' : '#fb7185'
        ctx.beginPath()
        ctx.arc(px, py, 4.2, 0, Math.PI * 2)
        ctx.fill()

        ctx.strokeStyle = isIncident ? 'rgba(251, 191, 36, 0.45)' : 'rgba(251, 113, 133, 0.45)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(px, py, 8 + Math.sin(t * 14) * 2, 0, Math.PI * 2)
        ctx.stroke()
      }
    }

    // Outgoing cyan firewall counter-pulses fired on every keystroke
    for (const p of pulsesRef.current) {
      const target = nodes[p.nodeIdx % nodes.length]
      const px = cx + (target.x - cx) * p.progress
      const py = cy + (target.y - cy) * p.progress
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.arc(px, py, 3.6, 0, Math.PI * 2)
      ctx.fill()
    }

    // Expanding EMP firewall rings on command execution
    for (const ring of ringsRef.current) {
      const alpha = Math.max(0, ring.life / ring.maxLife)
      ctx.strokeStyle = ring.color
      ctx.globalAlpha = alpha * 0.85
      ctx.lineWidth = 2.6
      ctx.beginPath()
      ctx.ellipse(cx, cy, ring.radius, ring.radius * 0.34, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    // Satellite nodes
    for (const n of nodes) {
      const fill = n.underAttack
        ? isIncident
          ? '#f59e0b'
          : '#f43f5e'
        : n.online
          ? '#22d3ee'
          : '#475569'
      ctx.fillStyle = '#091122'
      ctx.strokeStyle = fill
      ctx.lineWidth = n.underAttack ? 2.4 : 1.8
      ctx.beginPath()
      ctx.arc(n.x, n.y, n.underAttack ? 8 : 6.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()

      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.arc(n.x, n.y, 3, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = n.underAttack ? '#fde68a' : n.online ? '#bae6fd' : '#94a3b8'
      ctx.font = '700 9px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.textAlign = 'center'
      ctx.fillText(n.label, n.x, n.y < cy ? n.y - 12 : n.y + 17)
    }

    // Central Production Core Hexagon
    const coreR = 16
    ctx.save()
    ctx.translate(cx, cy)
    ctx.fillStyle = isIncident ? 'rgba(245, 158, 11, 0.22)' : 'rgba(34, 211, 238, 0.2)'
    ctx.strokeStyle = isIncident ? '#fbbf24' : '#38bdf8'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i - Math.PI / 6
      const hx = Math.cos(a) * coreR
      const hy = Math.sin(a) * coreR
      if (i === 0) ctx.moveTo(hx, hy)
      else ctx.lineTo(hx, hy)
    }
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#e0f2fe'
    ctx.font = '700 8px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('CORE', 0, 0.5)
    ctx.restore()

    // Corner telemetry tags inside radar
    ctx.fillStyle = isIncident ? '#fbbf24' : '#38bdf8'
    ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.textAlign = 'left'
    ctx.fillText(isIncident ? 'ALERT: P1 BREACH WAVE' : 'GLOBAL FIREWALL TOPOLOGY', 12, 16)
    ctx.textAlign = 'right'
    ctx.fillStyle = '#94a3b8'
    ctx.fillText(`THREAT ${Math.round(threatProgress * 100)}%`, width - 12, 16)

    if (breachFlashRef.current > 0) {
      ctx.fillStyle = `rgba(244, 63, 94, ${breachFlashRef.current * 0.28})`
      ctx.fillRect(0, 0, width, height)
    }
  }, [])

  const loadCommand = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const isIncidentTurn = completedCountRef.current > 0 && completedCountRef.current % 5 === 0
    let next: DevCommand

    if (isIncidentTurn) {
      const incidentPool =
        trackRef.current === 'all'
          ? P1_INCIDENTS
          : P1_INCIDENTS.filter((item) => item.track === trackRef.current)
      next =
        incidentPool[Math.floor(completedCountRef.current / 5) % incidentPool.length] ??
        P1_INCIDENTS[0]
    } else {
      const pool =
        trackRef.current === 'all'
          ? DEV_COMMANDS
          : DEV_COMMANDS.filter((item) => item.track === trackRef.current)
      next = pool[cursorRef.current % pool.length] ?? DEV_COMMANDS[0]
      cursorRef.current += 1
    }

    const duration =
      Math.max(4.8, 10.2 - (level - 1) * 0.32) +
      Math.max(0, next.cmd.length - 16) * 0.17 +
      (next.incident ? 1.2 : 0)

    itemRef.current = next
    typedRef.current = 0
    timeLeftRef.current = duration
    timeTotalRef.current = duration

    setActiveItem(next)
    setTyped(0)
    setTimeRatio(1)
    setTimeLeftSec(duration)
  }, [])

  const engine = useGameEngine({
    gameId: 'code-terminal',
    initialLives: 3,
    onReset: () => {
      itemRef.current = null
      typedRef.current = 0
      cursorRef.current = Math.floor(Math.random() * DEV_COMMANDS.length)
      completedCountRef.current = 0
      breachFlashRef.current = 0
      pulsesRef.current = []
      ringsRef.current = []
      setActiveItem(null)
      setTyped(0)
      setLogs([])
      setTimeRatio(1)
      setTimeLeftSec(10)
      setMissFlash(false)
      drawNetworkMap()
    },
    onStart: (actions) => {
      loadCommand(actions)
      drawNetworkMap()
    },
    onTick: (dt, actions) => {
      timeRef.current += dt
      breachFlashRef.current = Math.max(0, breachFlashRef.current - dt * 3.0)

      for (const p of pulsesRef.current) {
        p.progress += dt * 3.4
      }
      pulsesRef.current = pulsesRef.current.filter((p) => p.progress < 1)

      for (const r of ringsRef.current) {
        r.radius += dt * 310
        r.life -= dt
      }
      ringsRef.current = ringsRef.current.filter((r) => r.life > 0)

      if (itemRef.current) {
        timeLeftRef.current = Math.max(0, timeLeftRef.current - dt)
        setTimeRatio(timeLeftRef.current / Math.max(0.1, timeTotalRef.current))
        setTimeLeftSec(timeLeftRef.current)
        if (timeLeftRef.current <= 0) {
          breachFlashRef.current = 1
          const ended = actions.loseLife(1)
          if (!ended) loadCommand(actions)
        }
      }
      drawNetworkMap()
    },
    onKey: (char, actions) => {
      const current = itemRef.current
      if (!current) return

      if (char !== current.cmd[typedRef.current]) {
        actions.registerMiss()
        breachFlashRef.current = 0.55
        setMissFlash(true)
        window.setTimeout(() => setMissFlash(false), 180)
        drawNetworkMap()
        return
      }

      actions.registerHit()
      pulsesRef.current.push({
        nodeIdx: completedCountRef.current % 8,
        progress: 0,
        color: current.incident ? '#fbbf24' : '#38bdf8'
      })

      const nextTyped = typedRef.current + 1
      typedRef.current = nextTyped
      setTyped(nextTyped)

      if (nextTyped >= current.cmd.length) {
        const ratio = timeLeftRef.current / Math.max(0.1, timeTotalRef.current)
        completedCountRef.current += 1
        const bonus = current.incident ? 45 + Math.round(ratio * 25) : Math.round(20 + ratio * 28)
        actions.completeWord(current.cmd, bonus)
        ringsRef.current.push({
          radius: 18,
          life: 0.65,
          maxLife: 0.65,
          color: current.incident ? '#fbbf24' : '#22d3ee'
        })
        if (current.incident) {
          actions.gainLife(1, 'P1 Incident Resolved · +1 Shield')
        }
        setLogs((prev) => [
          ...prev.slice(-2),
          {
            id: logIdRef.current++,
            command: current.cmd,
            stdout: current.stdout,
            track: current.track.toUpperCase(),
            incident: current.incident
          }
        ])
        loadCommand(actions)
      }
      drawNetworkMap()
    }
  })

  useEffect(() => {
    drawNetworkMap()
    const onResize = () => drawNetworkMap()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [drawNetworkMap])

  const nodesOnline = engine.metrics.wordsCleared % 8
  const command = activeItem?.cmd ?? ''
  const clusterHealth = Math.min(100, Math.round(((nodesOnline + 1) / 8) * 100))

  const handleTrackSwitch = (nextTrack: CommandTrack) => {
    trackRef.current = nextTrack
    setTrack(nextTrack)
    if (engine.status === 'playing') {
      engine.restart()
    }
  }

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Defend global production nodes by executing real Git, Docker, SQL, and Linux CLI commands"
    >
      {/* Identical Full-Bleed Canvas Stage Across All 20 Games */}
      <canvas ref={mapCanvasRef} className="absolute inset-0 block h-full w-full" />

      <div className="relative z-[1] flex h-full min-h-0 w-full flex-col justify-between gap-2.5 p-3.5 sm:p-4">
        {/* Top Cluster Telemetry + Track Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line/65 bg-surface/80 px-3.5 py-2 backdrop-blur-sm">
          <div className="flex items-center gap-2 text-xs">
            <Server size={14} className="text-accent" />
            <span className="font-semibold text-text">Cyber Siege</span>
            <span className="text-faint">·</span>
            <span className="tnum text-sub">
              Wave {engine.metrics.level} · {clusterHealth}% online
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {TRACKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTrackSwitch(item.id)}
                className={cn(
                  'whitespace-nowrap rounded-md px-2 py-1 text-[10px] font-medium transition-colors',
                  track === item.id
                    ? 'bg-accent-soft text-accent'
                    : 'text-sub hover:bg-bg/50 hover:text-text'
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Lower Floating CLI Output + Active Command Prompt (leaves upper full-bleed radar open) */}
        <div className="mt-auto flex flex-col gap-2">
          {/* Executed Command + Realistic Stdout Log */}
          <div className="flex max-h-28 flex-col justify-end space-y-1 overflow-hidden font-mono text-xs">
            {logs.slice(-2).map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg border border-line/50 bg-bg/75 px-3 py-1.5 backdrop-blur-sm"
              >
                <div className="flex items-center justify-between gap-4 text-text">
                  <span className="truncate">
                    <span className="mr-2 text-accent">$</span>
                    {entry.command}
                  </span>
                  <span
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1 text-[10px]',
                      entry.incident ? 'font-semibold text-amber-400' : 'text-accent'
                    )}
                  >
                    <CheckCircle2 size={11} /> {entry.incident ? 'P1 RESOLVED' : entry.track}
                  </span>
                </div>
                <div className="mt-0.5 truncate pl-4 text-[11px] text-faint">{entry.stdout}</div>
              </div>
            ))}
          </div>

          {/* Educational Lesson Strip + Active CLI Prompt */}
          <div className="flex flex-col gap-2">
            {activeItem && (
              <div
                className={cn(
                  'flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-xs',
                  activeItem.incident
                    ? 'border-amber-400/50 bg-amber-400/10'
                    : 'border-accent/25 bg-accent-soft/45'
                )}
              >
                <span className="flex items-center gap-2 text-text">
                  {activeItem.incident ? (
                    <AlertTriangle size={13} className="shrink-0 text-amber-400" />
                  ) : (
                    <BookOpen size={13} className="shrink-0 text-accent" />
                  )}
                  <span>{activeItem.lesson}</span>
                </span>
                <span
                  className={cn(
                    'shrink-0 font-mono text-[10px] font-semibold uppercase tracking-[0.14em]',
                    activeItem.incident ? 'text-amber-400' : 'text-accent'
                  )}
                >
                  {activeItem.incident ? 'P1 · +1 SHIELD' : activeItem.track}
                </span>
              </div>
            )}

            <div
              className={cn(
                'rounded-2xl border px-4 py-3.5 font-mono transition-colors sm:px-5 sm:py-4',
                missFlash
                  ? 'border-error/70 bg-error/10'
                  : activeItem?.incident
                    ? 'border-amber-400/60 bg-bg/85 shadow-[0_10px_28px_-14px_rgba(245,158,11,0.3)]'
                    : 'border-line/75 bg-bg/80 shadow-[0_10px_28px_-14px_var(--c-shadow)]'
              )}
            >
              <div className="flex items-center gap-3 text-base font-medium tracking-wide sm:text-xl">
                <Terminal
                  size={17}
                  className={cn(
                    'shrink-0',
                    activeItem?.incident ? 'text-amber-400' : 'text-accent'
                  )}
                />
                <div className="min-w-0 flex-1 break-all">
                  <span className={activeItem?.incident ? 'text-amber-400' : 'text-accent'}>
                    {command.slice(0, typed)}
                  </span>
                  <span className="rounded-[2px] border-b-2 border-accent bg-accent/20 text-text">
                    {command[typed] ?? ''}
                  </span>
                  <span className="text-sub/65">{command.slice(typed + 1)}</span>
                </div>
                <span
                  className={cn(
                    'tnum shrink-0 text-xs font-semibold',
                    timeRatio < 0.25 ? 'text-error' : 'text-sub'
                  )}
                >
                  {timeLeftSec.toFixed(1)}s
                </span>
              </div>

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                <div
                  className={cn(
                    'h-full rounded-full transition-colors',
                    timeRatio < 0.25
                      ? 'bg-error'
                      : activeItem?.incident
                        ? 'bg-amber-400'
                        : 'bg-accent'
                  )}
                  style={{ width: `${Math.max(0, Math.min(100, timeRatio * 100))}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </GameShell>
  )
}
