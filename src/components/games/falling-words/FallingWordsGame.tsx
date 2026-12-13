/**
 * Falling Words — Endless arcade typing game.
 * Words descend across spaced lanes; typing a word's first letter locks onto
 * the lowest matching threat and higher intercepts award altitude bonuses.
 */

import { useCallback, useRef, useState } from 'react'
import { useGameEngine, type GameEngineActions } from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

interface FallingWord {
  id: number
  text: string
  typed: number
  x: number
  y: number
  speed: number
}

interface BurstFeedback {
  id: number
  x: number
  y: number
  points: number
}

const FLOOR_Y = 90
const LANES = [14, 28, 42, 56, 70, 82]

export default function FallingWordsGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('falling-words')
  const [words, setWords] = useState<FallingWord[]>([])
  const [lockedId, setLockedId] = useState<number | null>(null)
  const [bursts, setBursts] = useState<BurstFeedback[]>([])
  const [dangerFlash, setDangerFlash] = useState(false)

  const wordsRef = useRef<FallingWord[]>([])
  const lockedRef = useRef<number | null>(null)
  const nextIdRef = useRef(1)
  const spawnTimerRef = useRef(0)

  const spawnWord = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const active = wordsRef.current
    const maxConcurrent = Math.min(7, 3 + Math.floor(level / 2))
    if (active.length >= maxConcurrent) return

    const text = actions.nextWord({
      minLength: level <= 2 ? 3 : 4,
      maxLength: Math.min(11, 6 + level),
      excludeFirstLetters: active.map((w) => w.text[0] ?? ''),
      excludeWords: active.map((w) => w.text)
    })

    // Prefer lanes without a word near the top so tokens stay legible
    const recentTop = active.filter((w) => w.y < 28)
    const openLanes = LANES.filter((lane) => recentTop.every((w) => Math.abs(w.x - lane) >= 12))
    const pool = openLanes.length > 0 ? openLanes : LANES
    const x = pool[Math.floor(Math.random() * pool.length)]
    const speed = (8.5 + (level - 1) * 1.45) * (0.9 + Math.random() * 0.25)

    const item: FallingWord = { id: nextIdRef.current++, text, typed: 0, x, y: 2, speed }
    wordsRef.current = [...active, item]
    setWords(wordsRef.current)
  }, [])

  const addBurst = useCallback((x: number, y: number, points: number) => {
    const id = nextIdRef.current++
    setBursts((prev) => [...prev.slice(-6), { id, x, y, points }])
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((item) => item.id !== id))
    }, 650)
  }, [])

  const engine = useGameEngine({
    gameId: 'falling-words',
    initialLives: 4,
    onReset: () => {
      wordsRef.current = []
      lockedRef.current = null
      spawnTimerRef.current = 0
      setWords([])
      setLockedId(null)
      setBursts([])
      setDangerFlash(false)
    },
    onStart: (actions) => {
      spawnWord(actions)
      spawnTimerRef.current = 0.9
    },
    onTick: (dt, actions) => {
      const level = actions.getMetrics().level
      const spawnInterval = Math.max(0.85, 2.35 - (level - 1) * 0.16)
      spawnTimerRef.current -= dt
      if (spawnTimerRef.current <= 0 || wordsRef.current.length === 0) {
        spawnWord(actions)
        spawnTimerRef.current = spawnInterval
      }

      const survivors: FallingWord[] = []
      let missedCount = 0

      for (const word of wordsRef.current) {
        const nextY = word.y + word.speed * dt
        if (nextY >= FLOOR_Y) {
          missedCount += 1
          if (lockedRef.current === word.id) {
            lockedRef.current = null
            setLockedId(null)
          }
        } else {
          survivors.push({ ...word, y: nextY })
        }
      }

      wordsRef.current = survivors
      setWords(survivors)

      if (missedCount > 0) {
        setDangerFlash(true)
        window.setTimeout(() => setDangerFlash(false), 260)
        actions.loseLife(missedCount)
      }
    },
    onKey: (char, actions) => {
      const active = wordsRef.current
      let target =
        lockedRef.current !== null ? active.find((w) => w.id === lockedRef.current) : undefined

      if (!target) {
        // Prioritize the lowest matching word to prevent floor impacts
        const candidates = active.filter((w) => w.text[0] === char).sort((a, b) => b.y - a.y)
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
        const altitudeBonus = Math.round(((FLOOR_Y - target.y) / FLOOR_Y) * 15)
        const gained = actions.completeWord(target.text, altitudeBonus)
        addBurst(target.x, target.y, gained)

        wordsRef.current = active.filter((w) => w.id !== target!.id)
        lockedRef.current = null
        setLockedId(null)
        setWords(wordsRef.current)
        if (wordsRef.current.length === 0) spawnWord(actions)
      } else {
        wordsRef.current = active.map((w) =>
          w.id === target!.id ? { ...w, typed: nextTyped } : w
        )
        setWords(wordsRef.current)
      }
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Type any word's first letter to lock on · higher intercepts earn bonus points"
    >
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'linear-gradient(to right, var(--c-line) 1px, transparent 1px)',
            backgroundSize: '14% 100%'
          }}
        />

        {words.map((word) => {
          const isLocked = word.id === lockedId
          const isDanger = word.y >= FLOOR_Y - 18
          return (
            <div
              key={word.id}
              className={cn(
                'pointer-events-none absolute -translate-x-1/2 rounded-xl border px-3 py-1.5 font-mono text-base font-medium tracking-wide transition-colors',
                isLocked
                  ? 'z-10 border-accent bg-surface/95 shadow-lg shadow-black/40 ring-1 ring-accent/40'
                  : isDanger
                    ? 'border-error/60 bg-surface/90 text-error'
                    : 'border-line/70 bg-surface/85 text-text'
              )}
              style={{ left: `${word.x}%`, top: `${word.y}%` }}
            >
              <span className="text-accent">{word.text.slice(0, word.typed)}</span>
              <span className={cn(isLocked ? 'text-text' : isDanger ? 'text-error' : 'text-sub')}>
                {word.text.slice(word.typed)}
              </span>
            </div>
          )
        })}

        {bursts.map((burst) => (
          <div
            key={burst.id}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-4 font-mono text-xs font-bold text-accent animate-pulse"
            style={{ left: `${burst.x}%`, top: `${burst.y}%` }}
          >
            +{burst.points}
          </div>
        ))}

        <div
          className={cn(
            'pointer-events-none absolute inset-x-0 bottom-[10%] h-px transition-all duration-200',
            dangerFlash
              ? 'bg-error shadow-[0_0_24px_4px_var(--c-error)]'
              : 'bg-gradient-to-r from-transparent via-error/50 to-transparent'
          )}
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-[10%] items-center justify-center bg-gradient-to-t from-error/[0.08] to-transparent">
          <span className="text-[9px] font-semibold uppercase tracking-[0.22em] text-error/70">
            Impact zone
          </span>
        </div>
      </div>
    </GameShell>
  )
}
