/**
 * Anagram Burst — Word-unscrambling typing puzzle.
 * Displays scrambled letters with a countdown; typing the true word locks
 * letters into answer slots and awards early-deduction bonuses.
 */

import { useCallback, useRef, useState } from 'react'
import { Shuffle } from 'lucide-react'
import { useGameEngine, type GameEngineActions } from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

function scrambleWord(word: string): string[] {
  const letters = word.split('')
  if (letters.length <= 2) return letters.reverse()

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const copy = [...letters]
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    if (copy.join('') !== word) return copy
  }
  return [...letters.slice(1), letters[0]]
}

function computePuzzleTime(wordLength: number, level: number): number {
  return Math.max(4.5, 9.5 - (level - 1) * 0.45) + Math.max(0, wordLength - 4) * 0.75
}

export default function AnagramBurstGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('anagram-burst')
  const [word, setWord] = useState('')
  const [scrambled, setScrambled] = useState<string[]>([])
  const [typed, setTyped] = useState(0)
  const [timeRatio, setTimeRatio] = useState(1)
  const [missFlash, setMissFlash] = useState(false)

  const wordRef = useRef('')
  const typedRef = useRef(0)
  const timeLeftRef = useRef(8)
  const timeTotalRef = useRef(8)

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
  }, [])

  const engine = useGameEngine({
    gameId: 'anagram-burst',
    initialLives: 3,
    onReset: () => {
      wordRef.current = ''
      typedRef.current = 0
      setWord('')
      setScrambled([])
      setTyped(0)
      setTimeRatio(1)
      setMissFlash(false)
    },
    onStart: (actions) => loadPuzzle(actions),
    onTick: (dt, actions) => {
      if (!wordRef.current) return
      timeLeftRef.current = Math.max(0, timeLeftRef.current - dt)
      setTimeRatio(timeLeftRef.current / Math.max(0.1, timeTotalRef.current))
      if (timeLeftRef.current <= 0) {
        const ended = actions.loseLife(1)
        if (!ended) loadPuzzle(actions)
      }
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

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
        actions.completeWord(current, Math.round(20 + ratio * 25))
        loadPuzzle(actions)
      }
    }
  })

  // Track which scrambled tiles have already been consumed by typed prefix
  const consumedIndices = new Set<number>()
  const typedPrefix = word.slice(0, typed)
  for (const ch of typedPrefix) {
    const idx = scrambled.findIndex((tile, i) => tile === ch && !consumedIndices.has(i))
    if (idx !== -1) consumedIndices.add(idx)
  }

  // Reveal the next letter as a subtle hint when timer drops below 35%
  const showHint = timeRatio < 0.35

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Unscramble the jumbled letters and type the real word · hint appears at 35% time"
    >
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-8">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-line/60 bg-elevated/40 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-sub">
          <Shuffle size={12} className="text-accent" />
          <span>Scrambled letters</span>
        </div>

        {/* Scrambled tile bank */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {scrambled.map((ch, index) => {
            const used = consumedIndices.has(index)
            return (
              <div
                key={`${word}-src-${index}`}
                className={cn(
                  'flex h-12 w-10 items-center justify-center rounded-xl border font-mono text-xl font-semibold transition-all duration-150',
                  used
                    ? 'scale-90 border-line/30 bg-elevated/15 text-faint opacity-40'
                    : 'border-line/70 bg-elevated/50 text-text'
                )}
              >
                {ch}
              </div>
            )
          })}
        </div>

        {/* Answer slots */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
          {word.split('').map((ch, index) => {
            const isDone = index < typed
            const isCurrent = index === typed
            return (
              <div
                key={`${word}-ans-${index}`}
                className={cn(
                  'flex h-14 w-11 items-center justify-center rounded-xl border font-mono text-2xl font-semibold transition-all duration-150',
                  isDone
                    ? 'border-accent/55 bg-accent-soft text-accent'
                    : isCurrent && missFlash
                      ? 'border-error bg-error/15 text-error'
                      : isCurrent
                        ? 'border-accent bg-surface text-sub ring-1 ring-accent/35'
                        : 'border-line/50 bg-bg/40 text-faint'
                )}
              >
                {isDone ? ch : isCurrent && showHint ? ch : '_'}
              </div>
            )
          })}
        </div>

        {/* Countdown bar */}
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
          <div className="mt-2 flex justify-between text-[10px] text-faint">
            <span>{showHint ? 'Hint unlocked on active slot' : 'Deduce the word'}</span>
            <span className="tnum">{Math.round(timeRatio * 100)}%</span>
          </div>
        </div>
      </div>
    </GameShell>
  )
}
