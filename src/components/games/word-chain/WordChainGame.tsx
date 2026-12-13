/**
 * Word Chain — Letter-to-letter flow game.
 * Each new word begins with the last letter of the word just cleared,
 * displayed with a highlighted bridge letter and an accelerating chain timer.
 */

import { useCallback, useRef, useState } from 'react'
import { Link2 } from 'lucide-react'
import { useGameEngine, type GameEngineActions } from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

function computeChainTime(wordLength: number, level: number): number {
  return Math.max(2.0, 4.5 - (level - 1) * 0.24) + Math.max(0, wordLength - 4) * 0.2
}

export default function WordChainGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('word-chain')
  const [word, setWord] = useState('')
  const [typed, setTyped] = useState(0)
  const [history, setHistory] = useState<string[]>([])
  const [bridgeLetter, setBridgeLetter] = useState<string | null>(null)
  const [timeRatio, setTimeRatio] = useState(1)
  const [missFlash, setMissFlash] = useState(false)

  const wordRef = useRef('')
  const typedRef = useRef(0)
  const timeLeftRef = useRef(4.5)
  const timeTotalRef = useRef(4.5)

  const spawnNext = useCallback((actions: GameEngineActions, startLetter?: string) => {
    const level = actions.getMetrics().level
    const next = actions.nextWord({
      minLength: 3,
      maxLength: Math.min(11, 6 + level),
      startsWith: startLetter,
      excludeWords: wordRef.current ? [wordRef.current] : undefined
    })
    const duration = computeChainTime(next.length, level)

    wordRef.current = next
    typedRef.current = 0
    timeLeftRef.current = duration
    timeTotalRef.current = duration

    setWord(next)
    setTyped(0)
    setBridgeLetter(startLetter ?? null)
    setTimeRatio(1)
  }, [])

  const engine = useGameEngine({
    gameId: 'word-chain',
    initialLives: 3,
    onReset: () => {
      wordRef.current = ''
      typedRef.current = 0
      setWord('')
      setTyped(0)
      setHistory([])
      setBridgeLetter(null)
      setTimeRatio(1)
      setMissFlash(false)
    },
    onStart: (actions) => spawnNext(actions),
    onTick: (dt, actions) => {
      if (!wordRef.current) return
      timeLeftRef.current = Math.max(0, timeLeftRef.current - dt)
      setTimeRatio(timeLeftRef.current / Math.max(0.1, timeTotalRef.current))
      if (timeLeftRef.current <= 0) {
        const ended = actions.loseLife(1)
        if (!ended) spawnNext(actions)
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
        const bonus = bridgeLetter ? 15 : 0
        actions.completeWord(current, bonus)
        setHistory((prev) => [...prev.slice(-4), current])
        const lastChar = current[current.length - 1]
        spawnNext(actions, lastChar)
      }
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Every next word starts with the previous word's final letter · keep the chain unbroken"
    >
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-8">
        {/* Recent chain trail */}
        <div className="flex min-h-8 flex-wrap items-center justify-center gap-2">
          {history.map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line/50 bg-elevated/25 px-2.5 py-1 font-mono text-xs text-sub"
            >
              <span>{item.slice(0, -1)}</span>
              <span className="font-bold text-accent">{item.slice(-1)}</span>
              <Link2 size={10} className="text-faint" />
            </span>
          ))}
        </div>

        {/* Active chained word */}
        <div
          className={cn(
            'mt-5 rounded-2xl border px-8 py-6 font-mono text-4xl font-semibold tracking-[0.06em] transition-all sm:text-5xl',
            missFlash
              ? 'border-error/70 bg-error/10'
              : 'border-line/70 bg-elevated/35'
          )}
        >
          {word.split('').map((ch, idx) => {
            const isDone = idx < typed
            const isActive = idx === typed
            const isBridge = idx === 0 && Boolean(bridgeLetter)
            const isNextBridge = idx === word.length - 1
            return (
              <span
                key={`${word}-${idx}`}
                className={cn(
                  isDone
                    ? 'text-accent'
                    : isActive
                      ? 'border-b-2 border-accent text-text'
                      : isNextBridge
                        ? 'text-text underline decoration-accent/50 decoration-dotted underline-offset-8'
                        : 'text-sub/70',
                  isBridge && !isDone && 'rounded bg-accent-soft px-1 text-accent'
                )}
              >
                {ch}
              </span>
            )
          })}
        </div>

        {/* Chain link hint */}
        <div className="mt-4 text-[11px] text-sub">
          Next word will start with{' '}
          <span className="rounded bg-accent-soft px-1.5 py-0.5 font-mono font-bold uppercase text-accent">
            {word ? word[word.length - 1] : '—'}
          </span>
        </div>

        {/* Chain timer */}
        <div className="mt-6 w-full max-w-md">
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
