/**
 * Core Guard — Animated 4-axis tactical radar & plasma turret defense game.
 * Threats converge from North, South, East, and West toward the orbital reactor
 * core. Typing a threat's starting letter locks the turret onto that axis and
 * fires a live plasma laser pulse on every keystroke until vaporized.
 */

import { useCallback, useRef, useState } from 'react'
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
  /** Distance from center in percentage units (44 = edge, 10 = core hit). */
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

function threatCoords(axis: Axis, distance: number): { x: number; y: number } {
  if (axis === 'north') return { x: 50, y: 50 - distance }
  if (axis === 'south') return { x: 50, y: 50 + distance }
  if (axis === 'west') return { x: 50 - distance, y: 50 }
  return { x: 50 + distance, y: 50 }
}

function axisRotation(axis: Axis | null): number {
  if (axis === 'north') return 0
  if (axis === 'east') return 90
  if (axis === 'south') return 180
  if (axis === 'west') return 270
  return 0
}

export default function CoreDefenseGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('core-defense')
  const [threats, setThreats] = useState<Threat[]>([])
  const [lockedId, setLockedId] = useState<number | null>(null)
  const [hitFlash, setHitFlash] = useState(false)
  const [beamTarget, setBeamTarget] = useState<{ x: number; y: number; axis: Axis } | null>(null)

  const threatsRef = useRef<Threat[]>([])
  const lockedRef = useRef<number | null>(null)
  const nextIdRef = useRef(1)
  const spawnTimerRef = useRef(0)

  const spawnThreat = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const active = threatsRef.current
    if (active.length >= Math.min(6, 3 + Math.floor(level / 2))) return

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
      setBeamTarget(null)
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
      const coords = threatCoords(target.axis, target.distance)
      setBeamTarget({ ...coords, axis: target.axis })
      window.setTimeout(() => setBeamTarget(null), 130)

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

  const lockedThreat = threats.find((t) => t.id === lockedId) ?? null
  const turretAngle = axisRotation(beamTarget?.axis ?? lockedThreat?.axis ?? null)

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Defend the reactor core on all 4 axes · type any word's first letter to lock and fire"
    >
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {/* Tactical Radar Rings & Laser Beam SVG Layer */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <line x1="0" y1="50" x2="100" y2="50" stroke="var(--c-line)" strokeWidth="0.25" opacity="0.65" />
          <line x1="50" y1="0" x2="50" y2="100" stroke="var(--c-line)" strokeWidth="0.25" opacity="0.65" />
          <ellipse cx="50" cy="50" rx="18" ry="24" fill="none" stroke="var(--c-line)" strokeWidth="0.2" strokeDasharray="1.5 1.5" opacity="0.6" />
          <ellipse cx="50" cy="50" rx="34" ry="42" fill="none" stroke="var(--c-line)" strokeWidth="0.2" opacity="0.45" />
          {beamTarget && (
            <>
              <line
                x1="50"
                y1="50"
                x2={beamTarget.x}
                y2={beamTarget.y}
                stroke="var(--c-accent)"
                strokeWidth="1.2"
                opacity="0.45"
              />
              <line
                x1="50"
                y1="50"
                x2={beamTarget.x}
                y2={beamTarget.y}
                stroke="#ffffff"
                strokeWidth="0.35"
              />
            </>
          )}
        </svg>

        {/* Central Reactor Turret Core */}
        <div
          className={cn(
            'pointer-events-none absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 transition-all duration-150',
            hitFlash
              ? 'scale-110 border-error bg-error/20 shadow-[0_0_32px_var(--c-error)]'
              : 'border-accent/70 bg-surface shadow-[0_0_26px_-6px_var(--c-accent)]'
          )}
        >
          <svg
            viewBox="0 0 64 64"
            className="h-16 w-16 transition-transform duration-100"
            style={{ transform: `rotate(${turretAngle}deg)` }}
            aria-hidden="true"
          >
            <circle cx="32" cy="32" r="24" fill="none" stroke="var(--c-accent)" strokeWidth="1.5" strokeDasharray="8 6" opacity="0.6" />
            <circle cx="32" cy="32" r="14" fill="#1e293b" stroke="var(--c-accent)" strokeWidth="2" />
            {/* Directional plasma barrel */}
            <rect x="29" y="6" width="6" height="16" rx="2" fill="var(--c-accent)" />
            <circle cx="32" cy="32" r="6" fill={hitFlash ? 'var(--c-error)' : 'var(--c-accent)'} />
          </svg>
        </div>

        {/* Incoming radial threat pods */}
        {threats.map((threat) => {
          const isLocked = threat.id === lockedId
          const isClose = threat.distance < 20
          return (
            <div
              key={threat.id}
              className={cn(
                'pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-xl border px-3 py-1 font-mono text-sm font-medium tracking-wide whitespace-nowrap transition-shadow',
                isLocked
                  ? 'z-10 border-accent bg-surface/95 shadow-[0_0_18px_-4px_var(--c-accent)]'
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
