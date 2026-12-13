/**
 * Speed Blitz — High-Voltage Fuse Defusal Sprint.
 * A live sparking braided fuse burns steadily toward the detonator core.
 * Disarm each word cleanly to slice the circuit, inspect real split times &
 * burst WPM, and read ahead through the 2-word conveyor queue.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { Flame, Zap } from 'lucide-react'
import { readCanvasPalette, useGameEngine, type GameEngineActions } from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

function computeFuseDuration(wordLength: number, level: number): number {
  const base = Math.max(1.55, 3.8 - (level - 1) * 0.22)
  const lengthAllowance = Math.max(0, wordLength - 4) * 0.22
  return base + lengthAllowance
}

interface LastSplit {
  points: number
  seconds: number
  burstWpm: number
}

export default function SpeedBlitzGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('speed-blitz')
  const [word, setWord] = useState('')
  const [queue, setQueue] = useState<[string, string]>(['', ''])
  const [typed, setTyped] = useState(0)
  const [fuseRatio, setFuseRatio] = useState(1)
  const [fuseSecondsLeft, setFuseSecondsLeft] = useState(3.5)
  const [shake, setShake] = useState(false)
  const [lastSplit, setLastSplit] = useState<LastSplit | null>(null)
  const [bestSplit, setBestSplit] = useState<number | null>(null)
  const [fastStreak, setFastStreak] = useState(0)

  const fuseCanvasRef = useRef<HTMLCanvasElement>(null)
  const wordRef = useRef('')
  const queueRef = useRef<[string, string]>(['', ''])
  const typedRef = useRef(0)
  const fuseLeftRef = useRef(3.5)
  const fuseTotalRef = useRef(3.5)
  const wordStartedAtRef = useRef(0)
  const fastStreakRef = useRef(0)
  const bonusFuseRef = useRef(0)

  const pickNextWord = useCallback((actions: GameEngineActions, exclude: string[]) => {
    const level = actions.getMetrics().level
    return actions.nextWord({
      minLength: level <= 2 ? 3 : 4,
      maxLength: Math.min(12, 6 + level),
      excludeWords: exclude.filter(Boolean)
    })
  }, [])

  const loadWord = useCallback(
    (actions: GameEngineActions, advanceFromQueue = false) => {
      const level = actions.getMetrics().level
      let current: string
      let next1: string
      let next2: string

      if (advanceFromQueue && queueRef.current[0]) {
        current = queueRef.current[0]
        next1 = queueRef.current[1] || pickNextWord(actions, [current])
        next2 = pickNextWord(actions, [current, next1])
      } else {
        current = pickNextWord(actions, [wordRef.current])
        next1 = pickNextWord(actions, [current])
        next2 = pickNextWord(actions, [current, next1])
      }

      const duration = computeFuseDuration(current.length, level) + bonusFuseRef.current
      bonusFuseRef.current = 0

      wordRef.current = current
      queueRef.current = [next1, next2]
      typedRef.current = 0
      fuseLeftRef.current = duration
      fuseTotalRef.current = duration
      wordStartedAtRef.current = performance.now()

      setWord(current)
      setQueue([next1, next2])
      setTyped(0)
      setFuseRatio(1)
      setFuseSecondsLeft(duration)
    },
    [pickNextWord]
  )

  const triggerShake = useCallback(() => {
    setShake(true)
    window.setTimeout(() => setShake(false), 180)
  }, [])

  // Render live burning spark-tip braided fuse wire
  const drawFuse = useCallback((ratio: number, isUrgent: boolean, active: boolean) => {
    const canvas = fuseCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const rect = canvas.getBoundingClientRect()
    const w = Math.max(240, rect.width)
    const h = 44
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)

    const palette = readCanvasPalette()
    const padX = 18
    const cy = h / 2
    const trackLen = w - padX * 2
    const burnX = padX + trackLen * Math.max(0, Math.min(1, ratio))

    // Charred burnt wire trail (right side of ember)
    ctx.strokeStyle = `${palette.line}70`
    ctx.lineWidth = 3
    ctx.setLineDash([4, 5])
    ctx.beginPath()
    ctx.moveTo(burnX, cy)
    ctx.lineTo(w - padX, cy)
    ctx.stroke()
    ctx.setLineDash([])

    // Live braided unburnt fuse cord (left side toward detonator core)
    const cordGrad = ctx.createLinearGradient(padX, cy, burnX, cy)
    cordGrad.addColorStop(0, isUrgent ? palette.error : palette.accent)
    cordGrad.addColorStop(1, isUrgent ? '#ff9f43' : palette.accent)
    ctx.strokeStyle = cordGrad
    ctx.lineWidth = 5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(padX, cy)
    ctx.lineTo(burnX, cy)
    ctx.stroke()

    // Diagonal braid ticks along active fuse
    ctx.strokeStyle = `${palette.bg}65`
    ctx.lineWidth = 1.4
    for (let x = padX + 8; x < burnX - 4; x += 10) {
      ctx.beginPath()
      ctx.moveTo(x - 2, cy - 2.5)
      ctx.lineTo(x + 2, cy + 2.5)
      ctx.stroke()
    }

    // Left detonator terminal cap
    ctx.fillStyle = isUrgent ? palette.error : palette.elevated
    ctx.strokeStyle = isUrgent ? palette.error : palette.line
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.roundRect(4, cy - 10, 18, 20, 5)
    ctx.fill()
    ctx.stroke()

    // Sparking ember tip at burnX
    if (active && ratio > 0.01) {
      const now = performance.now() * 0.015
      const sparkColor = isUrgent ? palette.error : palette.accent
      ctx.fillStyle = `${sparkColor}35`
      ctx.beginPath()
      ctx.arc(burnX, cy, 11 + Math.sin(now) * 2, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(burnX, cy, 3.8, 0, Math.PI * 2)
      ctx.fill()

      // Flying ember sparks
      for (let i = 0; i < 8; i += 1) {
        const angle = ((i * 1.9 + now * 0.6) % (Math.PI * 2)) - Math.PI
        const dist = 5 + ((now * 2.4 + i * 7) % 13)
        const sx = burnX + Math.cos(angle) * dist
        const sy = cy + Math.sin(angle) * dist
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : sparkColor
        ctx.globalAlpha = Math.max(0.15, 1 - dist / 18)
        ctx.beginPath()
        ctx.arc(sx, sy, 1.5, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }
  }, [])

  const engine = useGameEngine({
    gameId: 'speed-blitz',
    initialLives: 3,
    onReset: () => {
      wordRef.current = ''
      queueRef.current = ['', '']
      typedRef.current = 0
      fuseLeftRef.current = 3.5
      fuseTotalRef.current = 3.5
      fastStreakRef.current = 0
      bonusFuseRef.current = 0
      setWord('')
      setQueue(['', ''])
      setTyped(0)
      setFuseRatio(1)
      setFuseSecondsLeft(3.5)
      setLastSplit(null)
      setBestSplit(null)
      setFastStreak(0)
    },
    onStart: (actions) => loadWord(actions, false),
    onTick: (dt, actions) => {
      if (!wordRef.current) return
      fuseLeftRef.current = Math.max(0, fuseLeftRef.current - dt)
      const ratio = fuseLeftRef.current / Math.max(0.1, fuseTotalRef.current)
      setFuseRatio(ratio)
      setFuseSecondsLeft(fuseLeftRef.current)
      drawFuse(ratio, ratio < 0.3, true)

      if (fuseLeftRef.current <= 0) {
        fastStreakRef.current = 0
        setFastStreak(0)
        triggerShake()
        const ended = actions.loseLife(1)
        if (!ended) loadWord(actions, true)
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
        const elapsedSec = Math.max(0.12, (performance.now() - wordStartedAtRef.current) / 1000)
        const burstWpm = Math.min(260, Math.round((current.length / 5 / elapsedSec) * 60))

        let overclockBonus = 0
        if (elapsedSec <= 1.35) {
          fastStreakRef.current += 1
          setFastStreak(fastStreakRef.current)
          if (fastStreakRef.current % 3 === 0) {
            overclockBonus = 40
            bonusFuseRef.current = 0.65
            actions.playSfx('powerup')
            actions.announce('Overclock 3× Fast Split · +0.65s Fuse!', 'powerup')
          }
        } else {
          fastStreakRef.current = 0
          setFastStreak(0)
        }

        const gained = actions.completeWord(current, Math.round(ratio * 30) + overclockBonus)
        setLastSplit({ points: gained, seconds: elapsedSec, burstWpm })
        setBestSplit((prev) => (prev === null || elapsedSec < prev ? elapsedSec : prev))
        loadWord(actions, true)
      }
    }
  })

  useEffect(() => {
    drawFuse(fuseRatio, fuseRatio < 0.3, engine.status === 'playing')
  }, [drawFuse, fuseRatio, engine.status])

  const urgent = fuseRatio < 0.3
  const wordProgressPct = word.length ? Math.round((typed / word.length) * 100) : 0

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Chain 3 fast splits (<1.35s) to trigger Overclock (+40 pts & +0.65s fuse cushion) · read ahead in the queue"
    >
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-8">
        {/* Live split-time telemetry */}
        <div className="flex min-h-7 flex-wrap items-center justify-center gap-3 text-xs">
          {lastSplit && engine.status === 'playing' ? (
            <div className="tnum inline-flex flex-wrap items-center justify-center gap-2.5 text-sub">
              <span className="inline-flex items-center gap-1 font-semibold text-accent">
                <Zap size={12} /> +{lastSplit.points}
              </span>
              <span className="text-faint">·</span>
              <span>{lastSplit.seconds.toFixed(2)}s split</span>
              <span className="text-faint">·</span>
              <span className="font-medium text-text">{lastSplit.burstWpm} wpm burst</span>
              {bestSplit !== null && (
                <>
                  <span className="text-faint">·</span>
                  <span className="text-faint">Best {bestSplit.toFixed(2)}s</span>
                </>
              )}
              {fastStreak > 0 && (
                <>
                  <span className="text-faint">·</span>
                  <span className="font-semibold text-amber-400">
                    Overclock {fastStreak % 3 || 3}/3
                  </span>
                </>
              )}
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-sub">
              <Flame size={12} className="text-accent" /> Fuse armed — disarm rapidly
            </span>
          )}
        </div>

        {/* Active defusal word module */}
        <div
          className={cn(
            'relative mt-3 overflow-hidden rounded-2xl border px-9 py-6 font-mono text-4xl font-semibold tracking-[0.06em] transition-transform sm:text-5xl',
            shake
              ? 'translate-x-1 border-error/80 bg-error/10'
              : urgent
                ? 'border-error/55 bg-surface shadow-[0_0_28px_-10px_var(--c-error)]'
                : 'border-line/70 bg-surface'
          )}
        >
          {/* Subtle disarm progress line along bottom edge */}
          <div
            className="absolute bottom-0 left-0 h-[3px] bg-accent transition-all duration-75"
            style={{ width: `${wordProgressPct}%` }}
          />
          <span className="text-accent">{word.slice(0, typed)}</span>
          <span className="border-b-2 border-accent text-text">{word[typed] ?? ''}</span>
          <span className="text-sub/55">{word.slice(typed + 1)}</span>
        </div>

        {/* Physical sparking fuse canvas */}
        <div className="mt-6 w-full max-w-md">
          <canvas ref={fuseCanvasRef} className="block h-[44px] w-full" />
          <div className="tnum flex items-center justify-between px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">
            <span className={cn(urgent && 'text-error')}>
              {urgent ? 'Critical — Cut now' : 'Burning fuse'}
            </span>
            <span className={cn(urgent ? 'text-error' : 'text-sub')}>
              {fuseSecondsLeft.toFixed(2)}s left
            </span>
          </div>
        </div>

        {/* 2-word read-ahead conveyor queue */}
        {queue[0] && (
          <div className="mt-6 flex items-center gap-2.5 text-xs">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">
              Queue
            </span>
            <span className="rounded-lg border border-line/65 bg-elevated/45 px-3 py-1 font-mono font-medium text-text">
              {queue[0]}
            </span>
            {queue[1] && (
              <>
                <span className="text-faint">→</span>
                <span className="rounded-lg border border-line/40 bg-elevated/20 px-2.5 py-1 font-mono text-sub/75">
                  {queue[1]}
                </span>
              </>
            )}
          </div>
        )}
      </div>
    </GameShell>
  )
}
