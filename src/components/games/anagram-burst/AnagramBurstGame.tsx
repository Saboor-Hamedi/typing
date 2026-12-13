/**
 * Anagram Burst — Tactile Letter-Tile Unscramble Board.
 * Scrambled bevelled letter tiles sit in a physical rack; typing the real word
 * pulls matching tiles down into solved answer slots. Press Space at any time
 * to re-shuffle remaining tiles without penalty.
 */

import { useCallback, useRef, useState } from 'react'
import { Shuffle, Sparkles } from 'lucide-react'
import { useGameEngine, type GameEngineActions } from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

function scrambleWord(word: string, avoid?: string): string[] {
  const letters = word.split('')
  if (letters.length <= 2) return letters.reverse()

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const copy = [...letters]
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    const joined = copy.join('')
    if (joined !== word && joined !== avoid) return copy
  }
  return [...letters.slice(1), letters[0]]
}

function computePuzzleTime(wordLength: number, level: number): number {
  return Math.max(4.8, 10.0 - (level - 1) * 0.45) + Math.max(0, wordLength - 4) * 0.8
}

export default function AnagramBurstGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('anagram-burst')
  const [word, setWord] = useState('')
  const [scrambled, setScrambled] = useState<string[]>([])
  const [typed, setTyped] = useState(0)
  const [timeRatio, setTimeRatio] = useState(1)
  const [secondsLeft, setSecondsLeft] = useState(8)
  const [missFlash, setMissFlash] = useState(false)
  const [cleanStreak, setCleanStreak] = useState(0)
  const [lastSolved, setLastSolved] = useState<{ word: string; points: number } | null>(null)

  const wordRef = useRef('')
  const typedRef = useRef(0)
  const timeLeftRef = useRef(8)
  const timeTotalRef = useRef(8)
  const cleanStreakRef = useRef(0)

  const loadPuzzle = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const next = actions.nextWord({
      minLength: Math.min(6, 4 + Math.floor(level / 3)),
      maxLength: Math.min(8, 5 + Math.floor(level / 2)),
      excludeWords: wordRef.current ? [wordRef.current] : undefined
    })
    const duration = computePuzzleTime(next.length, level)

    wordRef.current = next
    typedRef.current = 0
    timeLeftRef.current = duration
    timeTotalRef.current = duration

    setWord(next)
    setScrambled(scrambleWord(next))
    setTyped(0)
    setTimeRatio(1)
    setSecondsLeft(duration)
  }, [])

  const engine = useGameEngine({
    gameId: 'anagram-burst',
    initialLives: 3,
    onReset: () => {
      wordRef.current = ''
      typedRef.current = 0
      cleanStreakRef.current = 0
      setWord('')
      setScrambled([])
      setTyped(0)
      setTimeRatio(1)
      setSecondsLeft(8)
      setMissFlash(false)
      setCleanStreak(0)
      setLastSolved(null)
    },
    onStart: (actions) => loadPuzzle(actions),
    onTick: (dt, actions) => {
      if (!wordRef.current) return
      timeLeftRef.current = Math.max(0, timeLeftRef.current - dt)
      setTimeRatio(timeLeftRef.current / Math.max(0.1, timeTotalRef.current))
      setSecondsLeft(timeLeftRef.current)
      if (timeLeftRef.current <= 0) {
        cleanStreakRef.current = 0
        setCleanStreak(0)
        const ended = actions.loseLife(1)
        if (!ended) loadPuzzle(actions)
      }
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

      // Space re-shuffles the scrambled tile bank for fresh visual perspective
      if (char === ' ') {
        actions.playSfx('beat', 1)
        setScrambled((prev) => scrambleWord(current, prev.join('')))
        return
      }

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        setMissFlash(true)
        window.setTimeout(() => setMissFlash(false), 200)
        return
      }

      actions.registerHit()
      const nextTyped = typedRef.current + 1
      typedRef.current = nextTyped
      setTyped(nextTyped)

      if (nextTyped >= current.length) {
        const ratio = timeLeftRef.current / Math.max(0.1, timeTotalRef.current)
        const noHintBonus = ratio >= 0.35 ? 10 : 0
        const gained = actions.completeWord(current, Math.round(20 + ratio * 25 + noHintBonus))
        setLastSolved({ word: current, points: gained })
        if (ratio >= 0.35) {
          cleanStreakRef.current += 1
          setCleanStreak(cleanStreakRef.current)
          if (cleanStreakRef.current % 5 === 0) {
            actions.gainLife(1, `${cleanStreakRef.current}× Genius Solve · +1 Shield`)
          }
        } else {
          cleanStreakRef.current = 0
          setCleanStreak(0)
        }
        loadPuzzle(actions)
      }
    }
  })

  // Track which physical tiles from the scrambled tray have already dropped into answer slots
  const consumedIndices = new Set<number>()
  const typedPrefix = word.slice(0, typed)
  for (const ch of typedPrefix) {
    const idx = scrambled.findIndex((tile, i) => tile === ch && !consumedIndices.has(i))
    if (idx !== -1) consumedIndices.add(idx)
  }

  const showHint = timeRatio < 0.35

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Unscramble the tile rack · Space reshuffles tiles · 5× no-hint solves restore +1 shield"
    >
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-8">
        {/* Top cue & streak */}
        <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.14em] text-sub">
            <Shuffle size={13} className="text-accent" />
            <span>Tile rack · Space to shuffle</span>
          </span>
          <div className="flex items-center gap-1" title="5 no-hint solves restore +1 shield">
            {Array.from({ length: 5 }).map((_, i) => (
              <span
                key={i}
                className={cn(
                  'h-1.5 w-3 rounded-full transition-colors',
                  i < cleanStreak % 5 || (cleanStreak > 0 && cleanStreak % 5 === 0)
                    ? 'bg-accent'
                    : 'bg-line/70'
                )}
              />
            ))}
          </div>
          {cleanStreak > 1 && (
            <span className="tnum inline-flex items-center gap-1 text-[11px] font-semibold text-accent">
              <Sparkles size={12} /> {cleanStreak}× no-hint solve
            </span>
          )}
        </div>

        {/* Physical Letter Tile Tray */}
        <div className="mt-4 rounded-2xl border border-line/60 bg-elevated/35 px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {scrambled.map((ch, index) => {
              const used = consumedIndices.has(index)
              return (
                <div
                  key={`${word}-src-${index}`}
                  className={cn(
                    'flex h-12 w-11 items-center justify-center rounded-xl border font-mono text-xl font-bold uppercase transition-all duration-150',
                    used
                      ? 'translate-y-1 scale-90 border-dashed border-line/40 bg-bg/30 text-faint/35'
                      : 'border-line/80 bg-surface text-text shadow-[0_3px_0_0_var(--c-line)]'
                  )}
                >
                  {ch}
                </div>
              )
            })}
          </div>
        </div>

        {/* Solved Answer Rail */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {word.split('').map((ch, index) => {
            const isDone = index < typed
            const isCurrent = index === typed
            return (
              <div
                key={`${word}-ans-${index}`}
                className={cn(
                  'flex h-14 w-12 items-center justify-center rounded-xl border font-mono text-2xl font-bold uppercase transition-all duration-150',
                  isDone
                    ? 'border-accent/65 bg-accent-soft text-accent shadow-[0_2px_0_0_var(--c-accent)]'
                    : isCurrent && missFlash
                      ? 'border-error bg-error/15 text-error'
                      : isCurrent
                        ? 'border-accent bg-surface text-sub ring-1 ring-accent/40'
                        : 'border-line/50 bg-bg/45 text-faint'
                )}
              >
                {isDone ? ch : isCurrent && showHint ? ch : ''}
              </div>
            )
          })}
        </div>

        {/* Countdown gauge & last solved readout */}
        <div className="mt-7 w-full max-w-sm">
          <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
            <div
              className={cn(
                'h-full rounded-full transition-colors',
                timeRatio < 0.3 ? 'bg-error' : 'bg-accent'
              )}
              style={{ width: `${Math.max(0, Math.min(100, timeRatio * 100))}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-faint">
            <span>
              {showHint
                ? 'Next letter hint active'
                : lastSolved
                  ? `Solved "${lastSolved.word}" +${lastSolved.points}`
                  : 'Deduce the hidden word'}
            </span>
            <span className={cn('tnum font-medium', timeRatio < 0.3 ? 'text-error' : 'text-sub')}>
              {secondsLeft.toFixed(1)}s
            </span>
          </div>
        </div>
      </div>
    </GameShell>
  )
}
