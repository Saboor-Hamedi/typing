/**
 * Pulse Cadence — Audio-Visual Rhythm Typing Engine (Canvas 2D + Word Stage).
 * A radial 24-bar spectrum & concentric expanding pulse wave sync to live BPM.
 * Finish each word as the traveling wave hits the outer sweet-spot ring to
 * score PERFECT (+35) or GREAT (+18) timing bonuses and build a Beat Streak.
 */

import { useCallback, useRef, useState } from 'react'
import { Radio, Sparkles } from 'lucide-react'
import {
  fitCanvasToContainer,
  readCanvasPalette,
  useGameEngine,
  type GameEngineActions
} from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

function computeWordWindow(wordLength: number, level: number): number {
  return Math.max(2.7, 5.5 - (level - 1) * 0.24) + Math.max(0, wordLength - 4) * 0.26
}

type BeatGrade = 'perfect' | 'great' | 'good'

export default function PulseCadenceGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('pulse-cadence')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [word, setWord] = useState('')
  const [typed, setTyped] = useState(0)
  const [bpm, setBpm] = useState(72)
  const [inBeatZone, setInBeatZone] = useState(false)
  const [timeRatio, setTimeRatio] = useState(1)
  const [beatStreak, setBeatStreak] = useState(0)
  const [feedback, setFeedback] = useState<{ grade: BeatGrade; bonus: number } | null>(null)

  const wordRef = useRef('')
  const typedRef = useRef(0)
  const phaseRef = useRef(0)
  const hitEnergyRef = useRef(0)
  const beatFlashRef = useRef(0)
  const beatStreakRef = useRef(0)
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

  const drawRadar = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    const cx = width / 2
    const cy = height / 2
    const targetR = Math.min(width, height) * 0.34
    const phase = phaseRef.current
    const wave = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2)
    const sweet = wave >= 0.68

    ctx.clearRect(0, 0, width, height)

    // Soft radial ambient glow synced to beat
    const glow = ctx.createRadialGradient(cx, cy, targetR * 0.25, cx, cy, targetR * 1.3)
    glow.addColorStop(0, `${palette.accent}${sweet ? '22' : '0c'}`)
    glow.addColorStop(1, `${palette.bg}00`)
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, width, height)

    // Outer target sweet-spot band
    ctx.save()
    ctx.strokeStyle = sweet ? palette.accent : `${palette.line}90`
    ctx.lineWidth = sweet ? 10 : 6
    ctx.globalAlpha = sweet ? 0.22 : 0.14
    ctx.beginPath()
    ctx.arc(cx, cy, targetR, 0, Math.PI * 2)
    ctx.stroke()

    ctx.strokeStyle = sweet ? palette.accent : palette.line
    ctx.lineWidth = sweet ? 2 : 1.2
    ctx.globalAlpha = sweet ? 0.9 : 0.45
    ctx.beginPath()
    ctx.arc(cx, cy, targetR, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()

    // Traveling concentric pulse ring expanding into sweet spot
    const pulseR = targetR * (0.64 + wave * 0.36)
    ctx.save()
    ctx.strokeStyle = sweet ? palette.accent : palette.sub
    ctx.lineWidth = sweet ? 3 : 1.8
    ctx.globalAlpha = 0.35 + wave * 0.6
    ctx.beginPath()
    ctx.arc(cx, cy, pulseR, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()

    // 24 radial equalizer bars around target ring
    const bars = 24
    for (let i = 0; i < bars; i += 1) {
      const a = (Math.PI * 2 * i) / bars - Math.PI / 2
      const harmonic = 0.5 + 0.5 * Math.sin(phase * Math.PI * 4 + i * 0.9)
      const len = 6 + wave * 14 * harmonic + hitEnergyRef.current * 14 * ((i % 2) + 0.5)
      const x1 = cx + Math.cos(a) * (targetR + 6)
      const y1 = cy + Math.sin(a) * (targetR + 6)
      const x2 = cx + Math.cos(a) * (targetR + 6 + len)
      const y2 = cy + Math.sin(a) * (targetR + 6 + len)
      ctx.strokeStyle = sweet ? palette.accent : palette.line
      ctx.lineWidth = 2.4
      ctx.lineCap = 'round'
      ctx.globalAlpha = sweet ? 0.85 : 0.45
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    // Expanding shock ring on Perfect clear
    if (beatFlashRef.current > 0) {
      ctx.strokeStyle = palette.accent
      ctx.lineWidth = 2.5
      ctx.globalAlpha = beatFlashRef.current
      ctx.beginPath()
      ctx.arc(cx, cy, targetR + (1 - beatFlashRef.current) * 44, 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = 1
    }
  }, [])

  const engine = useGameEngine({
    gameId: 'pulse-cadence',
    initialLives: 3,
    onReset: () => {
      wordRef.current = ''
      typedRef.current = 0
      phaseRef.current = 0
      hitEnergyRef.current = 0
      beatFlashRef.current = 0
      beatStreakRef.current = 0
      setWord('')
      setTyped(0)
      setBpm(72)
      setInBeatZone(false)
      setTimeRatio(1)
      setBeatStreak(0)
      setFeedback(null)
      drawRadar()
    },
    onStart: (actions) => loadWord(actions),
    onTick: (dt, actions) => {
      if (!wordRef.current) return
      const level = actions.getMetrics().level
      const beatsPerSec = 1.15 + Math.min(0.85, (level - 1) * 0.08)
      setBpm(Math.round(beatsPerSec * 60))

      const prevPhase = phaseRef.current
      const rawNext = prevPhase + dt * beatsPerSec
      const nextPhase = rawNext % 1
      // Real Web Audio metronome tick synced to the expanding wave peak (0.5) & downbeat (0.0)
      if (prevPhase < 0.5 && rawNext >= 0.5) {
        actions.playSfx('beat', 2)
      } else if (rawNext >= 1) {
        actions.playSfx('beat', 1)
      }
      phaseRef.current = nextPhase
      hitEnergyRef.current = Math.max(0, hitEnergyRef.current - dt * 4.5)
      beatFlashRef.current = Math.max(0, beatFlashRef.current - dt * 2.4)

      const wave = 0.5 - 0.5 * Math.cos(phaseRef.current * Math.PI * 2)
      setInBeatZone(wave >= 0.68)

      timeLeftRef.current = Math.max(0, timeLeftRef.current - dt)
      setTimeRatio(timeLeftRef.current / Math.max(0.1, timeTotalRef.current))
      if (timeLeftRef.current <= 0) {
        beatStreakRef.current = 0
        setBeatStreak(0)
        const ended = actions.loseLife(1)
        if (!ended) loadWord(actions)
      }
      drawRadar()
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        return
      }

      actions.registerHit()
      hitEnergyRef.current = 1
      const nextTyped = typedRef.current + 1
      typedRef.current = nextTyped
      setTyped(nextTyped)

      if (nextTyped >= current.length) {
        const wave = 0.5 - 0.5 * Math.cos(phaseRef.current * Math.PI * 2)
        let grade: BeatGrade = 'good'
        let bonus = 8
        if (wave >= 0.78) {
          grade = 'perfect'
          bonus = 35
          beatFlashRef.current = 1
          beatStreakRef.current += 1
          setBeatStreak(beatStreakRef.current)
        } else if (wave >= 0.56) {
          grade = 'great'
          bonus = 18
          beatStreakRef.current += 1
          setBeatStreak(beatStreakRef.current)
        } else {
          beatStreakRef.current = 0
          setBeatStreak(0)
        }

        actions.completeWord(current, bonus)
        if (beatStreakRef.current > 0 && beatStreakRef.current % 5 === 0) {
          actions.gainLife(1, `${beatStreakRef.current}× On-Beat Flow · +1 Shield`)
        }
        setFeedback({ grade, bonus })
        window.setTimeout(() => setFeedback(null), 550)
        loadWord(actions)
      }
      drawRadar()
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Follow the live BPM pulse · finish on the outer ring for PERFECT (+35) · every 5× streak restores +1 shield"
    >
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden px-6 py-8">
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 block h-full w-full" />

        {/* Live Tempo & Beat Streak Strip */}
        <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 text-xs">
          <span
            className={cn(
              'tnum inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.14em]',
              inBeatZone ? 'text-accent' : 'text-sub'
            )}
          >
            <Radio size={13} />
            <span>
              {bpm} BPM · {inBeatZone ? 'Beat zone — finish now' : 'Hold rhythm'}
            </span>
          </span>
          <div className="flex items-center gap-1" title="5 on-beat clears restore +1 shield">
            {Array.from({ length: 5 }).map((_, i) => (
              <span
                key={i}
                className={cn(
                  'h-1.5 w-3 rounded-full transition-colors',
                  i < beatStreak % 5 || (beatStreak > 0 && beatStreak % 5 === 0)
                    ? 'bg-accent'
                    : 'bg-line/70'
                )}
              />
            ))}
          </div>
          {beatStreak > 1 && (
            <span className="tnum inline-flex items-center gap-1 text-[11px] font-semibold text-accent">
              <Sparkles size={12} /> {beatStreak}× on-beat
            </span>
          )}
        </div>

        {/* Active Word Stage */}
        <div
          className={cn(
            'relative z-10 mt-6 rounded-2xl border bg-surface/95 px-8 py-5 font-mono text-4xl font-semibold tracking-[0.06em] backdrop-blur-sm transition-colors sm:text-5xl',
            inBeatZone
              ? 'border-accent shadow-[0_0_28px_-10px_var(--c-accent)]'
              : 'border-line/75'
          )}
        >
          <span className="text-accent">{word.slice(0, typed)}</span>
          <span className="border-b-2 border-accent text-text">{word[typed] ?? ''}</span>
          <span className="text-sub/55">{word.slice(typed + 1)}</span>
        </div>

        {/* Timing Judgment Callout */}
        <div className="relative z-10 mt-4 h-6 text-xs font-bold uppercase tracking-[0.18em]">
          {feedback?.grade === 'perfect' && (
            <span className="text-accent">Perfect Beat +{feedback.bonus}!</span>
          )}
          {feedback?.grade === 'great' && (
            <span className="text-text">Great Timing +{feedback.bonus}</span>
          )}
          {feedback?.grade === 'good' && (
            <span className="text-sub">Cleared +{feedback.bonus}</span>
          )}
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
