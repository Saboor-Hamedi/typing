/**
 * Track Runner — 3-lane horizontal speed typing game.
 * Word barriers race from right to left across 3 parallel tracks; clear the
 * closest barrier before it crosses your defense line on the left.
 */

import { useCallback, useRef, useState } from 'react'
import { useGameEngine, type GameEngineActions } from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

interface Barrier {
  id: number
  text: string
  typed: number
  lane: 0 | 1 | 2
  /** Horizontal position in percent (94 = right spawn, 10 = breach). */
  x: number
  speed: number
}

const LANE_COUNT = 3
const BREACH_X = 10

export default function TrackRunnerGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('track-runner')
  const [barriers, setBarriers] = useState<Barrier[]>([])
  const [lockedId, setLockedId] = useState<number | null>(null)
  const [breachFlash, setBreachFlash] = useState(false)

  const barriersRef = useRef<Barrier[]>([])
  const lockedRef = useRef<number | null>(null)
  const nextIdRef = useRef(1)
  const spawnTimerRef = useRef(0)

  const spawnBarrier = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const active = barriersRef.current
    if (active.length >= Math.min(6, 3 + Math.floor(level / 2))) return

    const busyRightLanes = new Set(active.filter((b) => b.x > 65).map((b) => b.lane))
    const openLanes = ([0, 1, 2] as const).filter((lane) => !busyRightLanes.has(lane))
    const lanePool = openLanes.length > 0 ? openLanes : ([0, 1, 2] as const)
    const lane = lanePool[Math.floor(Math.random() * lanePool.length)]

    const text = actions.nextWord({
      minLength: 3,
      maxLength: Math.min(10, 5 + level),
      excludeFirstLetters: active.map((b) => b.text[0] ?? ''),
      excludeWords: active.map((b) => b.text)
    })

    const speed = (12.5 + (level - 1) * 1.9) * (0.9 + Math.random() * 0.22)
    const next: Barrier = { id: nextIdRef.current++, text, typed: 0, lane, x: 94, speed }
    barriersRef.current = [...active, next]
    setBarriers(barriersRef.current)
  }, [])

  const engine = useGameEngine({
    gameId: 'track-runner',
    initialLives: 4,
    onReset: () => {
      barriersRef.current = []
      lockedRef.current = null
      spawnTimerRef.current = 0
      setBarriers([])
      setLockedId(null)
      setBreachFlash(false)
    },
    onStart: (actions) => {
      spawnBarrier(actions)
      spawnTimerRef.current = 0.85
    },
    onTick: (dt, actions) => {
      const level = actions.getMetrics().level
      const interval = Math.max(0.8, 2.15 - (level - 1) * 0.14)
      spawnTimerRef.current -= dt
      if (spawnTimerRef.current <= 0 || barriersRef.current.length === 0) {
        spawnBarrier(actions)
        spawnTimerRef.current = interval
      }

      const survivors: Barrier[] = []
      let breaches = 0

      for (const barrier of barriersRef.current) {
        const nextX = barrier.x - barrier.speed * dt
        if (nextX <= BREACH_X) {
          breaches += 1
          if (lockedRef.current === barrier.id) {
            lockedRef.current = null
            setLockedId(null)
          }
        } else {
          survivors.push({ ...barrier, x: nextX })
        }
      }

      barriersRef.current = survivors
      setBarriers(survivors)

      if (breaches > 0) {
        setBreachFlash(true)
        window.setTimeout(() => setBreachFlash(false), 240)
        actions.loseLife(breaches)
      }
    },
    onKey: (char, actions) => {
      const active = barriersRef.current
      let target =
        lockedRef.current !== null ? active.find((b) => b.id === lockedRef.current) : undefined

      if (!target) {
        // Lock onto the closest barrier (lowest x) matching the typed letter
        const candidates = active.filter((b) => b.text[0] === char).sort((a, b) => a.x - b.x)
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
        const distanceBonus = Math.round(((target.x - BREACH_X) / (94 - BREACH_X)) * 18)
        actions.completeWord(target.text, distanceBonus)
        barriersRef.current = active.filter((b) => b.id !== target!.id)
        lockedRef.current = null
        setLockedId(null)
        setBarriers(barriersRef.current)
        if (barriersRef.current.length === 0) spawnBarrier(actions)
      } else {
        barriersRef.current = active.map((b) =>
          b.id === target!.id ? { ...b, typed: nextTyped } : b
        )
        setBarriers(barriersRef.current)
      }
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Clear incoming barriers across all 3 tracks before they cross the left line"
    >
      <div className="relative flex min-h-0 flex-1 flex-col justify-center gap-4 px-4 py-6">
        {/* Left breach line */}
        <div
          className={cn(
            'pointer-events-none absolute inset-y-0 left-[10%] w-0.5 transition-all duration-200',
            breachFlash
              ? 'bg-error shadow-[0_0_24px_4px_var(--c-error)]'
              : 'bg-gradient-to-b from-transparent via-error/60 to-transparent'
          )}
        />

        {Array.from({ length: LANE_COUNT }).map((_, laneIndex) => {
          const laneBarriers = barriers.filter((b) => b.lane === laneIndex)
          return (
            <div
              key={laneIndex}
              className="relative flex h-20 items-center rounded-2xl border border-line/55 bg-elevated/25"
            >
              <span className="pointer-events-none ml-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">
                L{laneIndex + 1}
              </span>

              {laneBarriers.map((barrier) => {
                const isLocked = barrier.id === lockedId
                const isDanger = barrier.x < 26
                return (
                  <div
                    key={barrier.id}
                    className={cn(
                      'pointer-events-none absolute -translate-x-1/2 rounded-xl border px-3.5 py-1.5 font-mono text-base font-medium whitespace-nowrap',
                      isLocked
                        ? 'z-10 border-accent bg-surface ring-1 ring-accent/45'
                        : isDanger
                          ? 'border-error/70 bg-surface text-error'
                          : 'border-line/70 bg-surface/90 text-text'
                    )}
                    style={{ left: `${barrier.x}%` }}
                  >
                    <span className="text-accent">{barrier.text.slice(0, barrier.typed)}</span>
                    <span
                      className={cn(isLocked ? 'text-text' : isDanger ? 'text-error' : 'text-sub')}
                    >
                      {barrier.text.slice(barrier.typed)}
                    </span>
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    </GameShell>
  )
}
