/**
 * Speed Blitz — High-tempo single-word sprint against a shrinking fuse.
 * Faster clears award larger speed bonuses while the fuse tightens each wave.
 */

import { useCallback, useRef, useState } from 'react'
import { Zap } from 'lucide-react'
import { useGameEngine, type GameEngineActions } from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

function computeFuseDuration(wordLength: number, level: number): number {
  const base = Math.max(1.55, 3.8 - (level - 1) * 0.22)
  const lengthAllowance = Math.max(0, wordLength - 4) * 0.22
  return base + lengthAllowance
}

export default function SpeedBlitzGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('speed-blitz')
  const [word, setWord] = useState('')
  const [nextPreview, setNextPreview] = useState('')
  const [typed, setTyped] = useState(0)
  const [fuseRatio, setFuseRatio] = useState(1)
  const [shake, setShake] = useState(false)
  const [lastGain, setLastGain] = useState<number | null>(null)

  const wordRef = useRef('')
  const nextRef = useRef('')
  const typedRef = useRef(0)
  const fuseLeftRef = useRef(3.5)
  const fuseTotalRef = useRef(3.5)

  const pickNextWord = useCallback((actions: GameEngineActions, exclude?: string) => {
    const level = actions.getMetrics().level
    return actions.nextWord({
      minLength: level <= 2 ? 3 : 4,
      maxLength: Math.min(12, 6 + level),
      excludeWords: exclude ? [exclude] : undefined
    })
  }, [])

  const loadWord = useCallback(
    (actions: GameEngineActions, forced?: string) => {
      const level = actions.getMetrics().level
      const current = forced ?? pickNextWord(actions)
      const upcoming = pickNextWord(actions, current)
      const duration = computeFuseDuration(current.length, level)

      wordRef.current = current
      nextRef.current = upcoming
      typedRef.current = 0
      fuseLeftRef.current = duration
      fuseTotalRef.current = duration

      setWord(current)
      setNextPreview(upcoming)
      setTyped(0)
      setFuseRatio(1)
    },
    [pickNextWord]
  )

  const triggerShake = useCallback(() => {
    setShake(true)
    window.setTimeout(() => setShake(false), 180)
  }, [])

  const engine = useGameEngine({
    gameId: 'speed-blitz',
    initialLives: 3,
    onReset: () => {
      wordRef.current = ''
      nextRef.current = ''
      typedRef.current = 0
      fuseLeftRef.current = 3.5
      fuseTotalRef.current = 3.5
      setWord('')
      setNextPreview('')
      setTyped(0)
      setFuseRatio(1)
      setLastGain(null)
    },
    onStart: (actions) => loadWord(actions),
    onTick: (dt, actions) => {
      if (!wordRef.current) return
      fuseLeftRef.current = Math.max(0, fuseLeftRef.current - dt)
      setFuseRatio(fuseLeftRef.current / Math.max(0.1, fuseTotalRef.current))

      if (fuseLeftRef.current <= 0) {
        triggerShake()
        const ended = actions.loseLife(1)
        if (!ended) loadWord(actions, nextRef.current || undefined)
      }
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        triggerShake()
        return
      }

      actions.registerHit()
      const nextIndex = typedRef.current + 1
      typedRef.current = nextIndex
      setTyped(nextIndex)

      if (nextIndex >= current.length) {
        const ratio = fuseLeftRef.current / Math.max(0.1, fuseTotalRef.current)
        const gained = actions.completeWord(current, Math.round(ratio * 30))
        setLastGain(gained)
        loadWord(actions, nextRef.current || undefined)
      }
    }
  })

  const urgent = fuseRatio < 0.3

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Clear each word before the fuse runs out · faster clears earn speed bonuses"
    >
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-8">
        <div className="h-6">
          {lastGain !== null && engine.status === 'playing' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold text-accent">
              <Zap size={11} /> +{lastGain}
            </span>
          )}
        </div>

        <div
          className={cn(
            'mt-3 rounded-2xl border px-8 py-6 font-mono text-4xl font-semibold tracking-[0.06em] transition-transform sm:text-5xl',
            shake
              ? 'translate-x-1 border-error/70 bg-error/10'
              : urgent
                ? 'border-error/50 bg-elevated/45'
                : 'border-line/70 bg-elevated/35'
          )}
        >
          <span className="text-accent">{word.slice(0, typed)}</span>
          <span className="border-b-2 border-accent text-text">{word[typed] ?? ''}</span>
          <span className="text-sub/60">{word.slice(typed + 1)}</span>
        </div>

        <div className="mt-7 w-full max-w-md">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-elevated">
            <div
              className={cn(
                'h-full rounded-full transition-colors duration-150',
                urgent ? 'bg-error' : 'bg-accent'
              )}
              style={{ width: `${Math.max(0, Math.min(100, fuseRatio * 100))}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">
            <span>{urgent ? 'Hurry!' : 'Fuse'}</span>
            <span className="tnum">{Math.round(fuseRatio * 100)}%</span>
          </div>
        </div>

        {nextPreview && (
          <div className="mt-7 flex items-center gap-2 text-xs text-faint">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em]">Next</span>
            <span className="rounded-lg border border-line/50 bg-elevated/25 px-2.5 py-1 font-mono text-sub">
              {nextPreview}
            </span>
          </div>
        )}
      </div>
    </GameShell>
  )
}
