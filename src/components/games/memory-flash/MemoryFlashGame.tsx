/**
 * Memory Flash — Visual chunking & recall typing game.
 * Each word flashes for a short window before masking into hidden tiles.
 */

import { useCallback, useRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useGameEngine, type GameEngineActions } from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

function computeFlashDuration(wordLength: number, level: number): number {
  const base = Math.max(0.6, 1.75 - (level - 1) * 0.13)
  return base + Math.max(0, wordLength - 4) * 0.08
}

export default function MemoryFlashGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('memory-flash')
  const [word, setWord] = useState('')
  const [typed, setTyped] = useState(0)
  const [visible, setVisible] = useState(true)
  const [revealRatio, setRevealRatio] = useState(1)
  const [peeking, setPeeking] = useState(false)
  const [missFlash, setMissFlash] = useState(false)

  const wordRef = useRef('')
  const typedRef = useRef(0)
  const revealLeftRef = useRef(0)
  const revealTotalRef = useRef(1.5)
  const peekLeftRef = useRef(0)
  const startedBlindRef = useRef(false)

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
    startedBlindRef.current = false

    setWord(next)
    setTyped(0)
    setVisible(true)
    setPeeking(false)
    setRevealRatio(1)
  }, [])

  const engine = useGameEngine({
    gameId: 'memory-flash',
    initialLives: 5,
    onReset: () => {
      wordRef.current = ''
      typedRef.current = 0
      revealLeftRef.current = 0
      peekLeftRef.current = 0
      startedBlindRef.current = false
      setWord('')
      setTyped(0)
      setVisible(true)
      setPeeking(false)
      setRevealRatio(1)
      setMissFlash(false)
    },
    onStart: (actions) => loadNext(actions),
    onTick: (dt) => {
      if (!wordRef.current) return

      if (revealLeftRef.current > 0) {
        revealLeftRef.current = Math.max(0, revealLeftRef.current - dt)
        setRevealRatio(revealLeftRef.current / Math.max(0.1, revealTotalRef.current))
        if (revealLeftRef.current === 0) {
          setVisible(false)
          if (typedRef.current === 0) startedBlindRef.current = true
        }
      }

      if (peekLeftRef.current > 0) {
        peekLeftRef.current = Math.max(0, peekLeftRef.current - dt)
        if (peekLeftRef.current === 0) setPeeking(false)
      }
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        setMissFlash(true)
        window.setTimeout(() => setMissFlash(false), 220)
        peekLeftRef.current = 0.65
        setPeeking(true)
        actions.loseLife(1)
        return
      }

      actions.registerHit()
      const nextIndex = typedRef.current + 1
      typedRef.current = nextIndex
      setTyped(nextIndex)

      if (nextIndex >= current.length) {
        const recallBonus = startedBlindRef.current || !visible ? 30 : 10
        actions.completeWord(current, recallBonus)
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
      footerHint="Memorize the flash, then type the masked letters · pure recall awards +30 bonus"
    >
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-8">
        <div
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em]',
            showLetters
              ? 'border-accent/40 bg-accent-soft text-accent'
              : 'border-line/70 bg-elevated/40 text-sub'
          )}
        >
          {showLetters ? <Eye size={12} /> : <EyeOff size={12} />}
          <span>{peeking ? 'Quick peek' : visible ? 'Memorize' : 'Type from memory'}</span>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {word.split('').map((ch, index) => {
            const isDone = index < typed
            const isCurrent = index === typed
            const revealed = isDone || showLetters
            return (
              <div
                key={`${word}-${index}`}
                className={cn(
                  'flex h-14 w-11 items-center justify-center rounded-xl border font-mono text-2xl font-semibold transition-all duration-150 sm:h-16 sm:w-12 sm:text-3xl',
                  isDone
                    ? 'border-accent/50 bg-accent-soft text-accent'
                    : isCurrent && missFlash
                      ? 'border-error bg-error/15 text-error'
                      : isCurrent
                        ? 'border-accent bg-elevated/70 text-text ring-1 ring-accent/35'
                        : 'border-line/70 bg-elevated/30 text-sub'
                )}
              >
                {revealed ? ch : '•'}
              </div>
            )
          })}
        </div>

        <div className="mt-7 w-full max-w-xs">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
            <div
              className="h-full rounded-full bg-accent transition-opacity"
              style={{
                width: `${visible ? Math.round(revealRatio * 100) : 0}%`,
                opacity: visible ? 1 : 0.2
              }}
            />
          </div>
          <div className="mt-2 text-center text-[10px] text-faint">
            {visible ? 'Word hides when the bar empties' : 'Type the remaining letters from memory'}
          </div>
        </div>
      </div>
    </GameShell>
  )
}
