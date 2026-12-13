/**
 * Memory Flash — Tactile Split-Flap Neural Shutter Board.
 * Words flash behind mechanical split-flap shutters before snapping closed.
 * Type from pure memory to build a Pure Recall Streak (+30 bonus), or press
 * Space for a quick tactical flash peek without losing a life (forfeits pure bonus).
 */

import { useCallback, useRef, useState } from 'react'
import { Eye, EyeOff, Sparkles } from 'lucide-react'
import { useGameEngine, type GameEngineActions } from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

function computeFlashDuration(wordLength: number, level: number): number {
  const base = Math.max(0.65, 1.85 - (level - 1) * 0.13)
  return base + Math.max(0, wordLength - 4) * 0.09
}

export default function MemoryFlashGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('memory-flash')
  const [word, setWord] = useState('')
  const [typed, setTyped] = useState(0)
  const [visible, setVisible] = useState(true)
  const [revealRatio, setRevealRatio] = useState(1)
  const [revealSeconds, setRevealSeconds] = useState(1.5)
  const [peeking, setPeeking] = useState(false)
  const [missedIndex, setMissedIndex] = useState<number | null>(null)
  const [pureStreak, setPureStreak] = useState(0)
  const [lastCallout, setLastCallout] = useState<string | null>(null)

  const wordRef = useRef('')
  const typedRef = useRef(0)
  const revealLeftRef = useRef(0)
  const revealTotalRef = useRef(1.5)
  const peekLeftRef = useRef(0)
  const usedPeekRef = useRef(false)
  const startedBlindRef = useRef(false)
  const visibleRef = useRef(true)
  const pureStreakRef = useRef(0)

  const loadNext = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const next = actions.nextWord({
      minLength: Math.min(7, 3 + Math.floor(level / 2)),
      maxLength: Math.min(11, 5 + level),
      excludeWords: wordRef.current ? [wordRef.current] : undefined
    })
    const duration = computeFlashDuration(next.length, level)

    wordRef.current = next
    typedRef.current = 0
    revealLeftRef.current = duration
    revealTotalRef.current = duration
    peekLeftRef.current = 0
    usedPeekRef.current = false
    startedBlindRef.current = false
    visibleRef.current = true

    setWord(next)
    setTyped(0)
    setVisible(true)
    setPeeking(false)
    setRevealRatio(1)
    setRevealSeconds(duration)
    setMissedIndex(null)
  }, [])

  const engine = useGameEngine({
    gameId: 'memory-flash',
    initialLives: 5,
    onReset: () => {
      wordRef.current = ''
      typedRef.current = 0
      revealLeftRef.current = 0
      peekLeftRef.current = 0
      usedPeekRef.current = false
      startedBlindRef.current = false
      visibleRef.current = true
      pureStreakRef.current = 0
      setWord('')
      setTyped(0)
      setVisible(true)
      setPeeking(false)
      setRevealRatio(1)
      setRevealSeconds(1.5)
      setMissedIndex(null)
      setPureStreak(0)
      setLastCallout(null)
    },
    onStart: (actions) => loadNext(actions),
    onTick: (dt) => {
      if (!wordRef.current) return

      if (revealLeftRef.current > 0) {
        revealLeftRef.current = Math.max(0, revealLeftRef.current - dt)
        setRevealRatio(revealLeftRef.current / Math.max(0.1, revealTotalRef.current))
        setRevealSeconds(revealLeftRef.current)
        if (revealLeftRef.current === 0) {
          visibleRef.current = false
          setVisible(false)
          if (typedRef.current === 0) startedBlindRef.current = true
        }
      }

      if (peekLeftRef.current > 0) {
        peekLeftRef.current = Math.max(0, peekLeftRef.current - dt)
        if (peekLeftRef.current === 0) {
          setPeeking(false)
          setMissedIndex(null)
        }
      }
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

      // Tactical quick-peek with Space when shutters are closed (forfeits pure-recall bonus, saves life)
      if (char === ' ') {
        if (!visibleRef.current && peekLeftRef.current <= 0) {
          usedPeekRef.current = true
          peekLeftRef.current = 0.45
          setPeeking(true)
        }
        return
      }

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        usedPeekRef.current = true
        pureStreakRef.current = 0
        setPureStreak(0)
        setMissedIndex(typedRef.current)
        peekLeftRef.current = 0.6
        setPeeking(true)
        actions.loseLife(1)
        return
      }

      actions.registerHit()
      const nextIndex = typedRef.current + 1
      typedRef.current = nextIndex
      setTyped(nextIndex)
      setMissedIndex(null)

      if (nextIndex >= current.length) {
        const isPureBlind = (startedBlindRef.current || !visibleRef.current) && !usedPeekRef.current
        const recallBonus = isPureBlind ? 30 : 10
        const gained = actions.completeWord(current, recallBonus)
        if (isPureBlind) {
          pureStreakRef.current += 1
          setPureStreak(pureStreakRef.current)
          if (pureStreakRef.current % 5 === 0) {
            actions.gainLife(1, `${pureStreakRef.current}× Pure Recall · +1 Shield`)
          }
          setLastCallout(`Pure recall +${gained}`)
        } else {
          pureStreakRef.current = 0
          setPureStreak(0)
          setLastCallout(`Cleared +${gained}`)
        }
        loadNext(actions)
      }
    }
  })

  const showLetters = visible || peeking

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Type from pure memory after shutters close · press Space to peek · 5× pure recall restores +1 shield"
    >
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-8">
        {/* Status & Pure Recall Streak Strip */}
        <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.14em]',
              showLetters ? 'text-accent' : 'text-sub'
            )}
          >
            {showLetters ? <Eye size={13} /> : <EyeOff size={13} />}
            <span>
              {peeking
                ? 'Shutter peek'
                : visible
                  ? `Exposure ${revealSeconds.toFixed(1)}s`
                  : 'Shutters closed — type from memory'}
            </span>
          </span>

          <div className="flex items-center gap-1" title="5 pure recalls restore +1 shield">
            {Array.from({ length: 5 }).map((_, i) => (
              <span
                key={i}
                className={cn(
                  'h-1.5 w-3 rounded-full transition-colors',
                  i < pureStreak % 5 || (pureStreak > 0 && pureStreak % 5 === 0)
                    ? 'bg-accent'
                    : 'bg-line/70'
                )}
              />
            ))}
          </div>

          {pureStreak > 0 && (
            <span className="tnum inline-flex items-center gap-1 text-[11px] font-semibold text-accent">
              <Sparkles size={12} /> {pureStreak}× pure recall
            </span>
          )}
        </div>

        {/* Mechanical Split-Flap Shutter Tiles */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {word.split('').map((ch, index) => {
            const isDone = index < typed
            const isCurrent = index === typed
            const isMissedSlot = missedIndex === index
            // On wrong key, reveal current missed tile brightly; on full exposure/Space peek, show all
            const revealed = isDone || visible || (peeking && (missedIndex === null || isMissedSlot))

            return (
              <div
                key={`${word}-${index}`}
                className={cn(
                  'relative flex h-16 w-12 items-center justify-center overflow-hidden rounded-xl border font-mono text-2xl font-semibold shadow-sm transition-all duration-150 sm:h-[72px] sm:w-14 sm:text-3xl',
                  isDone
                    ? 'border-accent/55 bg-accent-soft text-accent'
                    : isMissedSlot
                      ? 'border-error bg-error/15 text-error'
                      : isCurrent
                        ? 'border-accent bg-surface text-text ring-1 ring-accent/40'
                        : revealed
                          ? 'border-line/75 bg-surface text-text'
                          : 'border-line/60 bg-elevated/60 text-faint'
                )}
              >
                {/* Mechanical split-flap horizontal hinge crease */}
                <span className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-bg/50" />
                <span className="pointer-events-none absolute left-0 top-1/2 h-2 w-0.5 -translate-y-1/2 bg-line/70" />
                <span className="pointer-events-none absolute right-0 top-1/2 h-2 w-0.5 -translate-y-1/2 bg-line/70" />

                {revealed ? (
                  <span className="relative">{ch}</span>
                ) : (
                  /* Louvered shutter bars when hidden */
                  <span className="relative flex flex-col gap-1.5 opacity-40" aria-hidden="true">
                    <span className="block h-0.5 w-5 rounded bg-sub" />
                    <span className="block h-0.5 w-5 rounded bg-sub" />
                    <span className="block h-0.5 w-5 rounded bg-sub" />
                  </span>
                )}
              </div>
            )
          })}
        </div>

        {/* Optical shutter countdown bar */}
        <div className="mt-7 w-full max-w-sm">
          <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
            <div
              className="h-full rounded-full bg-accent transition-opacity"
              style={{
                width: `${visible ? Math.round(revealRatio * 100) : 0}%`,
                opacity: visible ? 1 : 0.2
              }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-faint">
            <span>
              {visible
                ? 'Shutters snap closed at 0.0s'
                : 'Press Space for a quick peek (no life lost)'}
            </span>
            {lastCallout && <span className="tnum font-medium text-accent">{lastCallout}</span>}
          </div>
        </div>
      </div>
    </GameShell>
  )
}
