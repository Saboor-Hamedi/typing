/**
 * Shared HUD, stage frame, and Start/Pause/Game Over overlays for all 10 games.
 * Keeps every game visually consistent with TypingZone's themes, fonts, and
 * surfaces profile-avatar level unlock targets and celebrations.
 */

import { useEffect, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  Flame,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX
} from 'lucide-react'
import type { GameEngineController, GameMeta } from '../../engine'
import { cn } from '../../lib/utils'
import GameOverlayModal from './GameOverlayModal'

interface GameShellProps {
  meta: GameMeta
  engine: GameEngineController
  onBack: () => void
  footerHint?: string
  children: ReactNode
}

export default function GameShell({ meta, engine, onBack, footerHint, children }: GameShellProps) {
  const {
    status,
    metrics,
    highScore,
    isFavorite,
    lastEvent,
    soundEnabled,
    toggleSound,
    toggleFavorite,
    togglePause,
    restart
  } = engine

  const [damageFlash, setDamageFlash] = useState(false)
  const [healFlash, setHealFlash] = useState(false)
  const [banner, setBanner] = useState<{ text: string; kind: 'accent' | 'heal' } | null>(null)

  useEffect(() => {
    if (status === 'gameover') {
      setDamageFlash(false)
      setHealFlash(false)
      setBanner(null)
    }
  }, [status])

  useEffect(() => {
    if (!lastEvent) return
    if (lastEvent.kind === 'damage' && status === 'playing') {
      setDamageFlash(true)
      const timer = window.setTimeout(() => setDamageFlash(false), 260)
      return () => window.clearTimeout(timer)
    }
    if ((lastEvent.kind === 'heal' || lastEvent.kind === 'powerup') && status === 'playing') {
      setHealFlash(true)
      if (lastEvent.label) setBanner({ text: lastEvent.label, kind: 'heal' })
      const timer = window.setTimeout(() => {
        setHealFlash(false)
        setBanner(null)
      }, 1400)
      return () => window.clearTimeout(timer)
    }
    if ((lastEvent.kind === 'waveup' || lastEvent.kind === 'milestone') && lastEvent.label) {
      setBanner({ text: lastEvent.label, kind: 'accent' })
      const timer = window.setTimeout(() => setBanner(null), 1300)
      return () => window.clearTimeout(timer)
    }
  }, [lastEvent, status])

  const liveNewPb =
    status === 'playing' && highScore.bestScore > 0 && metrics.score > highScore.bestScore
  const isOverdrive = status === 'playing' && metrics.combo >= 10
  const hasPbGhost = highScore.bestScore > 0
  const pbProgress = hasPbGhost
    ? Math.min(100, (metrics.score / highScore.bestScore) * 100)
    : ((metrics.wordsCleared % 8) / 8) * 100

  const [pbAnnounced, setPbAnnounced] = useState(false)
  useEffect(() => {
    if (status === 'idle' || metrics.score === 0) {
      setPbAnnounced(false)
    } else if (liveNewPb && !pbAnnounced) {
      setPbAnnounced(true)
      setBanner({ text: 'NEW PERSONAL BEST!', kind: 'heal' })
      const timer = window.setTimeout(() => setBanner(null), 1500)
      return () => window.clearTimeout(timer)
    }
  }, [liveNewPb, metrics.score, pbAnnounced, status])

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-2">
      {/* Subtle Uniform Top HUD (z-30 ensures custom tooltips always float above the game canvas) */}
      <header className="island-bar relative z-30 shrink-0 rounded-2xl px-4 py-2">
        <div className="flex min-h-[38px] items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="icon-btn !h-8 !w-8 shrink-0"
              data-tip="Back to Games"
              data-tip-pos="bottom"
              aria-label="Back to Games"
            >
              <ArrowLeft size={15} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 whitespace-nowrap">
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
                  {meta.accentBadge}
                </span>
                <span className="text-[10px] text-faint">·</span>
                <span className="tnum text-[10px] font-semibold uppercase tracking-[0.14em] text-sub">
                  Wave {metrics.level}
                </span>
              </div>
              <h1 className="truncate text-sm font-semibold text-text">{meta.title}</h1>
            </div>
          </div>

          {/* Live Telemetry */}
          <div className="flex shrink-0 items-center gap-3.5 sm:gap-5">
            <div className="text-right">
              <div className="flex items-center justify-end gap-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
                <span>Score</span>
                {liveNewPb && (
                  <span className="rounded bg-accent-soft px-1 text-[8px] text-accent">PB</span>
                )}
              </div>
              <div className="tnum text-sm font-semibold text-accent">
                {metrics.score.toLocaleString()}
              </div>
            </div>

            {highScore.bestScore > 0 && (
              <div className="hidden text-right md:block">
                <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
                  {liveNewPb ? 'New Best' : 'PB Ghost'}
                </div>
                <div className="tnum text-sm font-semibold text-sub">
                  {Math.max(highScore.bestScore, metrics.score).toLocaleString()}
                </div>
              </div>
            )}

            <div className="text-right">
              <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
                Combo
              </div>
              <div
                className={cn(
                  'tnum flex items-center justify-end gap-1 text-sm font-semibold transition-colors',
                  metrics.combo >= 5 ? 'text-accent' : 'text-text'
                )}
              >
                {metrics.combo > 0 && <Flame size={12} className="text-accent" />}
                <span>{metrics.combo}</span>
                {metrics.multiplier > 1 && (
                  <span className="rounded bg-accent-soft px-1 text-[10px] text-accent">
                    {metrics.multiplier}×
                  </span>
                )}
              </div>
            </div>

            <div className="hidden text-right sm:block">
              <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
                WPM
              </div>
              <div className="tnum text-sm font-semibold text-text">{metrics.wpm}</div>
            </div>

            <div className="hidden text-right sm:block">
              <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
                Acc
              </div>
              <div className="tnum text-sm font-semibold text-text">{metrics.accuracy}%</div>
            </div>

            {/* Lives */}
            <div className="flex items-center gap-1" aria-label={`${metrics.lives} lives left`}>
              {Array.from({ length: metrics.maxLives }).map((_, index) => {
                const alive = index < metrics.lives
                return (
                  <Heart
                    key={index}
                    size={14}
                    className={cn(
                      'transition-all duration-200',
                      alive ? 'fill-error text-error' : 'text-line'
                    )}
                  />
                )
              })}
            </div>

            {/* Controls */}
            <div className="flex items-center gap-1 border-l border-line/50 pl-2">
              <button
                type="button"
                onClick={toggleSound}
                className="icon-btn !h-8 !w-8"
                data-tip={soundEnabled ? 'Mute sounds' : 'Enable sounds'}
                data-tip-pos="bottom"
                data-tip-align="right"
                aria-label={soundEnabled ? 'Mute sounds' : 'Enable sounds'}
              >
                {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
              </button>
              <button
                type="button"
                onClick={toggleFavorite}
                className={cn('icon-btn !h-8 !w-8', isFavorite && 'text-accent hover:text-accent')}
                data-tip={isFavorite ? 'Remove favorite' : 'Add to favorites'}
                data-tip-pos="bottom"
                data-tip-align="right"
                aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                aria-pressed={isFavorite}
              >
                <Star size={14} className={cn(isFavorite && 'fill-accent')} />
              </button>
              {(status === 'playing' || status === 'paused') && (
                <button
                  type="button"
                  onClick={togglePause}
                  className="icon-btn !h-8 !w-8"
                  data-tip={status === 'paused' ? 'Resume (Esc)' : 'Pause (Esc)'}
                  data-tip-pos="bottom"
                  data-tip-align="right"
                  aria-label={status === 'paused' ? 'Resume game' : 'Pause game'}
                >
                  {status === 'paused' ? <Play size={14} /> : <Pause size={14} />}
                </button>
              )}
              <button
                type="button"
                onClick={restart}
                className="icon-btn !h-8 !w-8"
                data-tip="Restart (Tab)"
                data-tip-pos="bottom"
                data-tip-align="right"
                aria-label="Restart game"
              >
                <RotateCcw size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Live PB Ghost / Wave Progress Hairline */}
        <div className="absolute inset-x-0 bottom-0 h-[2px] overflow-hidden rounded-b-xl bg-line/40">
          <div
            className={cn(
              'h-full transition-all duration-200',
              liveNewPb ? 'bg-amber-400' : 'bg-accent'
            )}
            style={{ width: `${pbProgress}%` }}
          />
        </div>
      </header>

      {/* Identical Full-Bleed Playfield Stage Across All 20 Games */}
      <div
        className={cn(
          'relative min-h-0 w-full flex-1 overflow-hidden rounded-xl border bg-surface/80 transition-[border-color,box-shadow] duration-150',
          damageFlash && status === 'playing'
            ? 'translate-x-1 border-error/90 shadow-[inset_0_0_32px_-8px_var(--c-error)]'
            : healFlash && status === 'playing'
              ? 'border-accent shadow-[inset_0_0_32px_-10px_var(--c-accent)]'
              : isOverdrive
                ? 'border-accent/65 shadow-[0_0_24px_-12px_var(--c-accent)]'
                : 'border-line/65'
        )}
      >
        {/* Uniform stage blur whenever GameOverlayModal is visible (identical across all 20 games) */}
        <div
          className="relative h-full w-full transition-[filter,transform] duration-200"
          style={
            status !== 'playing'
              ? { filter: 'blur(9px) brightness(0.74) saturate(0.92)', transform: 'scale(1.02)' }
              : undefined
          }
        >
          {children}
        </div>

        {/* Subtle Floating Wave-Up / Streak Milestone / Shield Toast */}
        {banner && status === 'playing' && (
          <div
            className={cn(
              'pointer-events-none absolute left-1/2 top-4 z-10 -translate-x-1/2 rounded-full border bg-surface/95 px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] shadow-[0_10px_24px_-10px_var(--c-shadow)] backdrop-blur',
              banner.kind === 'heal'
                ? 'border-accent bg-accent-soft/90 text-accent'
                : 'border-accent/45 text-accent'
            )}
          >
            {banner.text}
          </div>
        )}

        {/* Unified Compact Overlay Modal (Idle, Paused, Game Over) */}
        <GameOverlayModal meta={meta} engine={engine} onBack={onBack} footerHint={footerHint} />
      </div>
    </div>
  )
}
