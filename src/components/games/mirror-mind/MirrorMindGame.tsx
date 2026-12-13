/**
 * Mirror Mind — Reversed-reflection typing challenge.
 * Words are displayed in reverse order inside a mirror chamber; players read
 * right-to-left and type the normal word forward before the timer expires.
 */

import { useCallback, useRef, useState } from 'react'
import { FlipHorizontal2 } from 'lucide-react'
import { useGameEngine, type GameEngineActions } from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

function computeMirrorTime(wordLength: number, level: number): number {
  return Math.max(3.2, 6.8 - (level - 1) * 0.35) + Math.max(0, wordLength - 4) * 0.45
}

export default function MirrorMindGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('mirror-mind')
  const [word, setWord] = useState('')
  const [typed, setTyped] = useState(0)
  const [timeRatio, setTimeRatio] = useState(1)
  const [missFlash, setMissFlash] = useState(false)

  const wordRef = useRef('')
  const typedRef = useRef(0)
  const timeLeftRef = useRef(6)
  const timeTotalRef = useRef(6)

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
  }, [])

  const engine = useGameEngine({
    gameId: 'mirror-mind',
    initialLives: 3,
    onReset: () => {
      wordRef.current = ''
      typedRef.current = 0
      setWord('')
      setTyped(0)
      setTimeRatio(1)
      setMissFlash(false)
    },
    onStart: (actions) => loadWord(actions),
    onTick: (dt, actions) => {
      if (!wordRef.current) return
      timeLeftRef.current = Math.max(0, timeLeftRef.current - dt)
      setTimeRatio(timeLeftRef.current / Math.max(0.1, timeTotalRef.current))
      if (timeLeftRef.current <= 0) {
        const ended = actions.loseLife(1)
        if (!ended) loadWord(actions)
      }
    },
    onKey: (char, actions) => {
      const current = wordRef.current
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
        actions.completeWord(current, Math.round(15 + ratio * 25))
        loadWord(actions)
      }
    }
  })

  // Reversed characters shown in the mirror panel
  const reversedChars = word.split('').reverse()

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Read the mirrored reflection right-to-left and type the normal word forward"
    >
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-8">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-line/60 bg-elevated/40 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-sub">
          <FlipHorizontal2 size={12} className="text-accent" />
          <span>Mirror reflection (read right → left)</span>
        </div>

        {/* Mirrored display */}
        <div
          className={cn(
            'mt-5 flex flex-wrap items-center justify-center gap-2 rounded-2xl border px-7 py-5',
            missFlash ? 'border-error/70 bg-error/10' : 'border-line/70 bg-elevated/35'
          )}
        >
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
                    ? 'bg-accent-soft text-accent'
                    : isNext
                      ? 'border border-accent/60 bg-surface text-text'
                      : 'text-sub'
                )}
              >
                {ch}
              </span>
            )
          })}
        </div>

        {/* Forward progress readout */}
        <div className="mt-6 flex items-center gap-1.5 font-mono text-lg tracking-widest">
          <span className="text-accent">{word.slice(0, typed)}</span>
          <span className="text-faint">{'·'.repeat(Math.max(0, word.length - typed))}</span>
        </div>

        {/* Reflection timer */}
        <div className="mt-6 w-full max-w-sm">
          <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
            <div
              className={cn(
                'h-full rounded-full transition-colors',
                timeRatio < 0.3 ? 'bg-error' : 'bg-accent'
              )}
              style={{ width: `${Math.max(0, Math.min(100, timeRatio * 100))}%` }}
            />
          </div>
        </div>
      </div>
    </GameShell>
  )
}
