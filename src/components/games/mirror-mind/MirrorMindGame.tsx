/**
 * Mirror Mind — Optical Reflection Chamber.
 * Words appear reversed inside a frosted glass mirror plane above a horizontal
 * optical axis. Read right-to-left and decode forward into the illuminated
 * output rail below before the reflection fades.
 */

import { useCallback, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, FlipHorizontal2, Sparkles } from 'lucide-react'
import { useGameEngine, type GameEngineActions } from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

function computeMirrorTime(wordLength: number, level: number): number {
  return Math.max(3.4, 7.0 - (level - 1) * 0.35) + Math.max(0, wordLength - 4) * 0.48
}

export default function MirrorMindGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('mirror-mind')
  const [word, setWord] = useState('')
  const [typed, setTyped] = useState(0)
  const [timeRatio, setTimeRatio] = useState(1)
  const [secondsLeft, setSecondsLeft] = useState(6)
  const [missFlash, setMissFlash] = useState(false)
  const [clarityStreak, setClarityStreak] = useState(0)
  const [lastDecode, setLastDecode] = useState<{ word: string; points: number } | null>(null)

  const wordRef = useRef('')
  const typedRef = useRef(0)
  const timeLeftRef = useRef(6)
  const timeTotalRef = useRef(6)
  const clarityStreakRef = useRef(0)

  const loadWord = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const next = actions.nextWord({
      minLength: 3,
      maxLength: Math.min(9, 5 + Math.floor(level / 2)),
      excludeWords: wordRef.current ? [wordRef.current] : undefined
    })
    const duration = computeMirrorTime(next.length, level)

    wordRef.current = next
    typedRef.current = 0
    timeLeftRef.current = duration
    timeTotalRef.current = duration

    setWord(next)
    setTyped(0)
    setTimeRatio(1)
    setSecondsLeft(duration)
  }, [])

  const engine = useGameEngine({
    gameId: 'mirror-mind',
    initialLives: 3,
    onReset: () => {
      wordRef.current = ''
      typedRef.current = 0
      clarityStreakRef.current = 0
      setWord('')
      setTyped(0)
      setTimeRatio(1)
      setSecondsLeft(6)
      setMissFlash(false)
      setClarityStreak(0)
      setLastDecode(null)
    },
    onStart: (actions) => loadWord(actions),
    onTick: (dt, actions) => {
      if (!wordRef.current) return
      timeLeftRef.current = Math.max(0, timeLeftRef.current - dt)
      setTimeRatio(timeLeftRef.current / Math.max(0.1, timeTotalRef.current))
      setSecondsLeft(timeLeftRef.current)
      if (timeLeftRef.current <= 0) {
        clarityStreakRef.current = 0
        setClarityStreak(0)
        const ended = actions.loseLife(1)
        if (!ended) loadWord(actions)
      }
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        clarityStreakRef.current = 0
        setClarityStreak(0)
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
        const isFastClarity = ratio >= 0.5
        const clarityBonus = isFastClarity ? 10 : 0
        const gained = actions.completeWord(current, Math.round(15 + ratio * 25 + clarityBonus))
        if (isFastClarity) {
          clarityStreakRef.current += 1
          setClarityStreak(clarityStreakRef.current)
          if (clarityStreakRef.current % 5 === 0) {
            actions.gainLife(1, `${clarityStreakRef.current}× Optical Clarity · +1 Shield`)
          }
        } else {
          clarityStreakRef.current = 0
          setClarityStreak(0)
        }
        setLastDecode({ word: current, points: gained })
        loadWord(actions)
      }
    }
  })

  const reversedChars = word.split('').reverse()

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Read right-to-left and decode forward · 5× fast clean decodes (>50% time) restore +1 shield"
    >
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-8">
        {/* Top mirror cue & Optical Clarity streak */}
        <div className="flex flex-wrap items-center justify-center gap-3 text-[11px]">
          <span className="inline-flex items-center gap-2 font-semibold uppercase tracking-[0.14em] text-sub">
            <FlipHorizontal2 size={13} className="text-accent" />
            <span>Mirror glass · Read right-to-left</span>
            <ArrowLeft size={12} className="text-accent" />
          </span>
          <div className="flex items-center gap-1" title="5 fast clean decodes restore +1 shield">
            {Array.from({ length: 5 }).map((_, i) => (
              <span
                key={i}
                className={cn(
                  'h-1.5 w-3 rounded-full transition-colors',
                  i < clarityStreak % 5 || (clarityStreak > 0 && clarityStreak % 5 === 0)
                    ? 'bg-accent'
                    : 'bg-line/70'
                )}
              />
            ))}
          </div>
          {clarityStreak > 1 && (
            <span className="tnum inline-flex items-center gap-1 font-semibold text-accent">
              <Sparkles size={12} /> {clarityStreak}× clarity
            </span>
          )}
        </div>

        {/* Frosted Optical Mirror Chamber */}
        <div
          className={cn(
            'relative mt-4 overflow-hidden rounded-2xl border px-7 py-5 transition-colors',
            missFlash ? 'border-error/75 bg-error/10' : 'border-line/75 bg-surface/90'
          )}
        >
          {/* Diagonal frosted glass reflection sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,transparent_20%,rgba(255,255,255,0.06)_38%,transparent_54%)]"
          />

          <div className="relative flex flex-wrap items-center justify-center gap-2">
            {reversedChars.map((ch, revIdx) => {
              const normalIdx = word.length - 1 - revIdx
              const isDone = normalIdx < typed
              const isNext = normalIdx === typed
              return (
                <span
                  key={`${word}-rev-${revIdx}`}
                  className={cn(
                    'inline-flex h-12 w-10 items-center justify-center rounded-xl font-mono text-2xl font-semibold transition-all duration-150',
                    isDone
                      ? 'bg-accent-soft/50 text-accent/55'
                      : isNext
                        ? 'border border-accent bg-bg text-text ring-1 ring-accent/35'
                        : 'bg-elevated/45 text-sub'
                  )}
                >
                  {ch}
                </span>
              )
            })}
          </div>
        </div>

        {/* Glowing Optical Reflection Axis Divider */}
        <div className="my-4 flex w-full max-w-md items-center gap-3">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent via-accent/60 to-accent/20" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">
            Reflection Axis
          </span>
          <span className="h-px flex-1 bg-gradient-to-l from-transparent via-accent/60 to-accent/20" />
        </div>

        {/* Forward Decoded Output Rail */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {word.split('').map((ch, idx) => {
            const isDone = idx < typed
            const isCurrent = idx === typed
            return (
              <div
                key={`${word}-fwd-${idx}`}
                className={cn(
                  'flex h-12 w-10 items-center justify-center rounded-xl border font-mono text-xl font-semibold transition-all duration-150',
                  isDone
                    ? 'border-accent/60 bg-accent-soft text-accent'
                    : isCurrent
                      ? 'border-accent/80 bg-surface text-sub'
                      : 'border-line/50 bg-bg/40 text-faint'
                )}
              >
                {isDone ? ch : ''}
              </div>
            )
          })}
        </div>

        <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-faint">
          <span>Decode forward</span>
          <ArrowRight size={11} className="text-accent" />
          {lastDecode && (
            <span className="tnum ml-2 font-medium text-accent">
              Last: {lastDecode.word} +{lastDecode.points}
            </span>
          )}
        </div>

        {/* Reflection timer */}
        <div className="mt-5 w-full max-w-sm">
          <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
            <div
              className={cn(
                'h-full rounded-full transition-colors',
                timeRatio < 0.3 ? 'bg-error' : 'bg-accent'
              )}
              style={{ width: `${Math.max(0, Math.min(100, timeRatio * 100))}%` }}
            />
          </div>
          <div className="tnum mt-1.5 flex justify-between text-[11px] text-faint">
            <span>Optical lock</span>
            <span className={cn(timeRatio < 0.3 ? 'text-error' : 'text-sub')}>
              {secondsLeft.toFixed(1)}s
            </span>
          </div>
        </div>
      </div>
    </GameShell>
  )
}
