/**
 * Core Defense — 4-directional radial typing defense game.
 * Threats spawn along North, South, East, and West axes and converge on
 * the central core. Typing a threat's starting letter locks on & vaporizes it.
 */

import { useCallback, useRef, useState } from 'react'
import { Shield } from 'lucide-react'
import { useGameEngine, type GameEngineActions } from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

type Axis = 'north' | 'south' | 'east' | 'west'

interface Threat {
  id: number
  text: string
  typed: number
  axis: Axis
  /** Distance from center in percentage units (46 = edge, 8 = core hit). */
  distance: number
  speed: number
}

const AXES: Axis[] = ['north', 'south', 'east', 'west']
const CORE_RADIUS = 10

function threatPosition(axis: Axis, distance: number): { left: string; top: string } {
  if (axis === 'north') return { left: '50%', top: `${50 - distance}%` }
  if (axis === 'south') return { left: '50%', top: `${50 + distance}%` }
  if (axis === 'west') return { left: `${50 - distance}%`, top: '50%' }
  return { left: `${50 + distance}%`, top: '50%' }
}

export default function CoreDefenseGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('core-defense')
  const [threats, setThreats] = useState<Threat[]>([])
  const [lockedId, setLockedId] = useState<number | null>(null)
  const [hitFlash, setHitFlash] = useState(false)

  const threatsRef = useRef<Threat[]>([])
  const lockedRef = useRef<number | null>(null)
  const nextIdRef = useRef(1)
  const spawnTimerRef = useRef(0)

  const spawnThreat = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const active = threatsRef.current
    if (active.length >= Math.min(6, 3 + Math.floor(level / 2))) return

    // Pick an axis that has the fewest threats near the outer edge
    const outerAxes = new Set(active.filter((t) => t.distance > 34).map((t) => t.axis))
    const openAxes = AXES.filter((axis) => !outerAxes.has(axis))
    const pool = openAxes.length > 0 ? openAxes : AXES
    const axis = pool[Math.floor(Math.random() * pool.length)]

    const text = actions.nextWord({
      minLength: 3,
      maxLength: Math.min(10, 5 + level),
      excludeFirstLetters: active.map((t) => t.text[0] ?? ''),
      excludeWords: active.map((t) => t.text)
    })

    const speed = (5.2 + (level - 1) * 0.95) * (0.9 + Math.random() * 0.2)
    const threat: Threat = {
      id: nextIdRef.current++,
      text,
      typed: 0,
      axis,
      distance: 44,
      speed
    }
    threatsRef.current = [...active, threat]
    setThreats(threatsRef.current)
  }, [])

  const engine = useGameEngine({
    gameId: 'core-defense',
    initialLives: 4,
    onReset: () => {
      threatsRef.current = []
      lockedRef.current = null
      spawnTimerRef.current = 0
      setThreats([])
      setLockedId(null)
      setHitFlash(false)
    },
    onStart: (actions) => {
      spawnThreat(actions)
      spawnTimerRef.current = 1.0
    },
    onTick: (dt, actions) => {
      const level = actions.getMetrics().level
      const interval = Math.max(0.95, 2.4 - (level - 1) * 0.15)
      spawnTimerRef.current -= dt
      if (spawnTimerRef.current <= 0 || threatsRef.current.length === 0) {
        spawnThreat(actions)
        spawnTimerRef.current = interval
      }

      const nextList: Threat[] = []
      let breaches = 0

      for (const threat of threatsRef.current) {
        const nextDist = threat.distance - threat.speed * dt
        if (nextDist <= CORE_RADIUS) {
          breaches += 1
          if (lockedRef.current === threat.id) {
            lockedRef.current = null
            setLockedId(null)
          }
        } else {
          nextList.push({ ...threat, distance: nextDist })
        }
      }

      threatsRef.current = nextList
      setThreats(nextList)

      if (breaches > 0) {
        setHitFlash(true)
        window.setTimeout(() => setHitFlash(false), 240)
        actions.loseLife(breaches)
      }
    },
    onKey: (char, actions) => {
      const active = threatsRef.current
      let target =
        lockedRef.current !== null ? active.find((t) => t.id === lockedRef.current) : undefined

      if (!target) {
        // Lock onto the closest matching threat to protect the core
        const candidates = active
          .filter((t) => t.text[0] === char)
          .sort((a, b) => a.distance - b.distance)
        target = candidates[0]
        if (!target) {
          actions.registerMiss()
          return
        }
        lockedRef.current = target.id
        setLockedId(target.id)
      }

      if (char !== target.text[target.typed]) {
        actions.registerMiss()
        return
      }

      actions.registerHit()
      const nextTyped = target.typed + 1

      if (nextTyped >= target.text.length) {
        const rangeBonus = Math.round((target.distance / 44) * 18)
        actions.completeWord(target.text, rangeBonus)
        threatsRef.current = active.filter((t) => t.id !== target!.id)
        lockedRef.current = null
        setLockedId(null)
        setThreats(threatsRef.current)
        if (threatsRef.current.length === 0) spawnThreat(actions)
      } else {
        threatsRef.current = active.map((t) =>
          t.id === target!.id ? { ...t, typed: nextTyped } : t
        )
        setThreats(threatsRef.current)
      }
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Defend the reactor core on all 4 axes · type any word's first letter to lock on"
    >
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {/* Crosshair axis lines */}
        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-line/45" />
        <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-line/45" />

        {/* Central Reactor Core */}
        <div
          className={cn(
            'pointer-events-none absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 transition-all duration-200',
            hitFlash
              ? 'scale-110 border-error bg-error/20 text-error shadow-[0_0_30px_var(--c-error)]'
              : 'border-accent/60 bg-surface text-accent shadow-[0_0_24px_-6px_var(--c-accent)]'
          )}
        >
          <Shield size={22} />
        </div>

        {/* Incoming radial threats */}
        {threats.map((threat) => {
          const isLocked = threat.id === lockedId
          const isClose = threat.distance < 20
          return (
            <div
              key={threat.id}
              className={cn(
                'pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-xl border px-3 py-1 font-mono text-sm font-medium tracking-wide whitespace-nowrap',
                isLocked
                  ? 'z-10 border-accent bg-surface/95 ring-1 ring-accent/40'
                  : isClose
                    ? 'border-error/70 bg-surface/95 text-error'
                    : 'border-line/70 bg-surface/85 text-text'
              )}
              style={threatPosition(threat.axis, threat.distance)}
            >
              <span className="text-accent">{threat.text.slice(0, threat.typed)}</span>
              <span className={cn(isLocked ? 'text-text' : isClose ? 'text-error' : 'text-sub')}>
                {threat.text.slice(threat.typed)}
              </span>
            </div>
          )
        })}
      </div>
    </GameShell>
  )
}
