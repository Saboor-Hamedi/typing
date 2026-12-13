/**
 * Pulse Cadence — Rhythm-synced typing game.
 * A visual beat ring pulses continuously around the word stage; finishing
 * a word while the ring enters the beat sweet-spot awards a Perfect bonus.
 */

import { useCallback, useRef, useState } from 'react'
import { Radio } from 'lucide-react'
import { useGameEngine, type GameEngineActions } from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

function computeWordWindow(wordLength: number, level: number): number {
  return Math.max(2.6, 5.4 - (level - 1) * 0.24) + Math.max(0, wordLength - 4) * 0.25
}

export default function PulseCadenceGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('pulse-cadence')
  const [word, setWord] = useState('')
  const [typed, setTyped] = useState(0)
  /** Normalized beat phase [0..1]; sweet-spot is >= 0.72. */
  const [pulse, setPulse] = useState(0)
  const [timeRatio, setTimeRatio] = useState(1)
  const [feedback, setFeedback] = useState<'perfect' | 'good' | null>(null)

  const wordRef = useRef('')
  const typedRef = useRef(0)
  const phaseRef = useRef(0)
  const timeLeftRef = useRef(5)
  const timeTotalRef = useRef(5)

  const loadWord = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const next = actions.nextWord({
      minLength: 3,
      maxLength: Math.min(10, 5 + level),
      excludeWords: wordRef.current ? [wordRef.current] : undefined
    })
    const duration = computeWordWindow(next.length, level)

    wordRef.current = next
    typedRef.current = 0
    timeLeftRef.current = duration
    timeTotalRef.current = duration

    setWord(next)
    setTyped(0)
    setTimeRatio(1)
  }, [])

  const engine = useGameEngine({
    gameId: 'pulse-cadence',
    initialLives: 3,
    onReset: () => {
      wordRef.current = ''
      typedRef.current = 0
      phaseRef.current = 0
      setWord('')
      setTyped(0)
      setPulse(0)
      setTimeRatio(1)
      setFeedback(null)
    },
    onStart: (actions) => loadWord(actions),
    onTick: (dt, actions) => {
      if (!wordRef.current) return
      const level = actions.getMetrics().level
      // Tempo increases smoothly from ~75 BPM upward
      const beatsPerSec = 1.15 + Math.min(0.85, (level - 1) * 0.08)
      phaseRef.current = (phaseRef.current + dt * beatsPerSec) % 1
      const wave = 0.5 - 0.5 * Math.cos(phaseRef.current * Math.PI * 2)
      setPulse(wave)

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
        return
      }

      actions.registerHit()
      const nextTyped = typedRef.current + 1
      typedRef.current = nextTyped
      setTyped(nextTyped)

      if (nextTyped >= current.length) {
        const wave = 0.5 - 0.5 * Math.cos(phaseRef.current * Math.PI * 2)
        const isPerfect = wave >= 0.68
        actions.completeWord(current, isPerfect ? 35 : 8)
        setFeedback(isPerfect ? 'perfect' : 'good')
        window.setTimeout(() => setFeedback(null), 500)
        loadWord(actions)
      }
    }
  })

  const inBeatZone = pulse >= 0.68
  const ringScale = 0.88 + pulse * 0.24

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Complete each word while the pulse ring glows in the beat zone for +35 Perfect bonus"
    >
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden px-6 py-8">
        {/* Expanding cadence ring */}
        <div
          className={cn(
            'pointer-events-none absolute h-64 w-64 rounded-full border-2 transition-colors duration-75',
            inBeatZone
              ? 'border-accent shadow-[0_0_32px_-4px_var(--c-accent)]'
              : 'border-line/50'
          )}
          style={{ transform: `scale(${ringScale.toFixed(3)})` }}
        />

        <div
          className={cn(
            'relative z-10 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em]',
            inBeatZone
              ? 'border-accent/60 bg-accent-soft text-accent'
              : 'border-line/60 bg-elevated/40 text-sub'
          )}
        >
          <Radio size={12} />
          <span>{inBeatZone ? 'Beat zone — finish now!' : 'Hold cadence'}</span>
        </div>

        {/* Active word */}
        <div className="relative z-10 mt-6 rounded-2xl border border-line/70 bg-surface/95 px-8 py-5 font-mono text-4xl font-semibold tracking-[0.06em] sm:text-5xl">
          <span className="text-accent">{word.slice(0, typed)}</span>
          <span className="border-b-2 border-accent text-text">{word[typed] ?? ''}</span>
          <span className="text-sub/60">{word.slice(typed + 1)}</span>
        </div>

        {/* Beat judgment */}
        <div className="relative z-10 mt-4 h-6 text-xs font-bold uppercase tracking-[0.18em]">
          {feedback === 'perfect' && <span className="text-accent">Perfect Beat +35!</span>}
          {feedback === 'good' && <span className="text-sub">Cleared +8</span>}
        </div>

        {/* Word timeout bar */}
        <div className="relative z-10 mt-4 w-full max-w-xs">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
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
