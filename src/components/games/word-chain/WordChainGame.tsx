/**
 * Word Chain — Connected Linkup Track.
 * Each new word begins with the final letter of the previous cleared word,
 * visually forging a continuous chain of linked word nodes with an escalating
 * chain-length multiplier bonus.
 */

import { useCallback, useRef, useState } from 'react'
import { ArrowRight, Link2 } from 'lucide-react'
import { useGameEngine, type GameEngineActions } from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

function computeChainTime(wordLength: number, level: number): number {
  return Math.max(2.1, 4.6 - (level - 1) * 0.24) + Math.max(0, wordLength - 4) * 0.22
}

export default function WordChainGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('word-chain')
  const [word, setWord] = useState('')
  const [typed, setTyped] = useState(0)
  const [history, setHistory] = useState<string[]>([])
  const [chainLength, setChainLength] = useState(0)
  const [bridgeLetter, setBridgeLetter] = useState<string | null>(null)
  const [timeRatio, setTimeRatio] = useState(1)
  const [secondsLeft, setSecondsLeft] = useState(4.5)
  const [missFlash, setMissFlash] = useState(false)

  const wordRef = useRef('')
  const typedRef = useRef(0)
  const chainRef = useRef(0)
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
    setSecondsLeft(duration)
  }, [])

  const engine = useGameEngine({
    gameId: 'word-chain',
    initialLives: 3,
    onReset: () => {
      wordRef.current = ''
      typedRef.current = 0
      chainRef.current = 0
      setWord('')
      setTyped(0)
      setHistory([])
      setChainLength(0)
      setBridgeLetter(null)
      setTimeRatio(1)
      setSecondsLeft(4.5)
      setMissFlash(false)
    },
    onStart: (actions) => spawnNext(actions),
    onTick: (dt, actions) => {
      if (!wordRef.current) return
      timeLeftRef.current = Math.max(0, timeLeftRef.current - dt)
      setTimeRatio(timeLeftRef.current / Math.max(0.1, timeTotalRef.current))
      setSecondsLeft(timeLeftRef.current)
      if (timeLeftRef.current <= 0) {
        chainRef.current = 0
        setChainLength(0)
        setHistory([])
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
        const nextChain = chainRef.current + 1
        chainRef.current = nextChain
        setChainLength(nextChain)
        const chainBonus = Math.min(45, nextChain * 5)
        actions.completeWord(current, chainBonus)
        if (nextChain % 10 === 0) {
          actions.gainLife(1, `${nextChain}-Link Flow · +1 Shield`)
        }
        setHistory((prev) => [...prev.slice(-3), current])
        const lastChar = current[current.length - 1]
        spawnNext(actions, lastChar)
      }
    }
  })

  const nextStartChar = word ? word[word.length - 1] : ''

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Every word begins with the previous word's final letter · every 10-link chain restores +1 shield"
    >
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-8">
        {/* Live Chain Link Counter */}
        <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.14em] text-sub">
            <Link2 size={13} className="text-accent" />
            <span className="tnum">
              {chainLength > 0 ? `${chainLength}-link chain` : 'Start the chain'}
            </span>
          </span>
          <div className="flex items-center gap-1" title="Every 10 links restores +1 shield">
            {Array.from({ length: 10 }).map((_, i) => (
              <span
                key={i}
                className={cn(
                  'h-1.5 w-2 rounded-full transition-colors',
                  i < chainLength % 10 || (chainLength > 0 && chainLength % 10 === 0)
                    ? 'bg-accent'
                    : 'bg-line/70'
                )}
              />
            ))}
          </div>
          {chainLength > 0 && (
            <span className="tnum text-[11px] font-semibold text-accent">
              +{Math.min(45, (chainLength + 1) * 5)} next link bonus
            </span>
          )}
        </div>

        {/* Connected Chain Node Trail */}
        <div className="mt-4 flex min-h-10 flex-wrap items-center justify-center gap-1.5">
          {history.length > 0 ? (
            history.map((item, idx) => (
              <div key={`${item}-${idx}`} className="flex items-center gap-1.5">
                <span className="inline-flex items-center rounded-lg border border-line/60 bg-surface px-2.5 py-1 font-mono text-xs text-sub">
                  <span>{item.slice(0, -1)}</span>
                  <span className="font-bold text-accent">{item.slice(-1)}</span>
                </span>
                <span className="flex items-center text-accent/70" aria-hidden="true">
                  <span className="h-[1.5px] w-3 bg-accent/55" />
                  <ArrowRight size={11} />
                </span>
              </div>
            ))
          ) : (
            <span className="text-[11px] text-faint">
              Cleared words link together into a continuous trail here
            </span>
          )}
        </div>

        {/* Active Chained Word with Incoming & Outgoing Bridge Sockets */}
        <div className="mt-5 flex items-center gap-3">
          {bridgeLetter && (
            <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-accent/50 bg-accent-soft font-mono text-sm font-bold uppercase text-accent">
                {bridgeLetter}
              </span>
              <span className="h-[2px] w-4 bg-accent/60" />
            </div>
          )}

          <div
            className={cn(
              'rounded-2xl border px-8 py-6 font-mono text-4xl font-semibold tracking-[0.06em] transition-all sm:text-5xl',
              missFlash ? 'border-error/75 bg-error/10' : 'border-line/75 bg-surface'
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
                          ? 'text-text underline decoration-accent/65 decoration-dotted underline-offset-8'
                          : 'text-sub/70',
                    isBridge && !isDone && 'rounded bg-accent-soft px-1 text-accent'
                  )}
                >
                  {ch}
                </span>
              )
            })}
          </div>

          {nextStartChar && (
            <div className="hidden items-center gap-1.5 sm:flex">
              <span className="h-[2px] w-4 bg-line/70" />
              <span
                title={`Next word starts with ${nextStartChar.toUpperCase()}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-dashed border-accent/55 bg-elevated/40 font-mono text-sm font-bold uppercase text-accent"
              >
                {nextStartChar}
              </span>
            </div>
          )}
        </div>

        {/* Outgoing bridge hint */}
        <div className="mt-4 text-xs text-sub">
          Outgoing bridge letter:{' '}
          <span className="font-mono font-bold uppercase text-accent">
            {nextStartChar || '—'}
          </span>
        </div>

        {/* Chain timer */}
        <div className="mt-5 w-full max-w-md">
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
            <span>{timeRatio < 0.3 ? 'Chain breaking!' : 'Link timer'}</span>
            <span className={cn(timeRatio < 0.3 ? 'text-error' : 'text-sub')}>
              {secondsLeft.toFixed(1)}s
            </span>
          </div>
        </div>
      </div>
    </GameShell>
  )
}
