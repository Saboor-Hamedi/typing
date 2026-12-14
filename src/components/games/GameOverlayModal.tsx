/**
 * Single unified, compact overlay modal shared across all TypingZone games
 * for Idle (Start), Paused, and Game Over states.
 *
 * Designed to match the subtle, understated visual language of the main app:
 * - Uniform ~10% glass backdrop blur so the live game world remains visible.
 * - Compact single-surface card with hairline dividers (no nested boxes).
 */

import { Play, RotateCcw, Sparkles, Trophy } from 'lucide-react'
import {
  ARCADE_PACE_CONFIG,
  TRAINING_PACKS,
  type ArcadePace,
  type GameEngineController,
  type GameMeta
} from '../../engine'
import { cn } from '../../lib/utils'

interface GameOverlayModalProps {
  meta: GameMeta
  engine: GameEngineController
  onBack: () => void
  footerHint?: string
}

export default function GameOverlayModal({
  meta,
  engine,
  onBack,
  footerHint
}: GameOverlayModalProps) {
  const {
    status,
    metrics,
    highScore,
    isNewBest,
    pace,
    setPace,
    trainingPack,
    setTrainingPack,
    activeRequirement,
    levelUnlock,
    start,
    togglePause,
    restart
  } = engine

  if (status === 'playing') return null

  const activePackMeta =
    TRAINING_PACKS.find((pack) => pack.id === trainingPack) ?? TRAINING_PACKS[0]
  const activePaceMeta = ARCADE_PACE_CONFIG[pace]
  const isPaused = status === 'paused'

  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center bg-bg/45 p-4 backdrop-blur-[2.5px] transition-opacity duration-150"
      role="dialog"
      aria-modal="true"
      aria-label={`${meta.title} ${status}`}
    >
      <div
        className={cn(
          'w-full rounded-xl border border-line/70 bg-surface/94 text-left shadow-[0_14px_38px_-14px_var(--c-shadow)] backdrop-blur-md',
          isPaused ? 'max-w-[268px] p-4' : 'max-w-[336px] p-4'
        )}
      >
        {/* ── IDLE / START STATE ───────────────────────────────────────────── */}
        {status === 'idle' && (
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight text-text">{meta.title}</h2>
              <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-accent">
                {meta.accentBadge}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-sub">{meta.tagline}</p>

            {/* Primary concise control rule */}
            {meta.rules[0] && (
              <p className="mt-2 border-t border-line/45 pt-2 text-[11px] leading-snug text-faint">
                {meta.rules[0]}
              </p>
            )}

            {/* Compact Pack + Pace controls */}
            <div className="mt-3 space-y-2 border-t border-line/45 pt-2.5">
              <div>
                <div className="mb-1 flex items-center justify-between text-[10px]">
                  <span className="font-medium text-sub">Pack</span>
                  <span className="text-faint">{activePackMeta.label}</span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {TRAINING_PACKS.map((pack) => {
                    const active = pack.id === trainingPack
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => setTrainingPack(pack.id)}
                        title={pack.description}
                        className={cn(
                          'rounded-md py-1 text-[10px] font-medium transition-colors',
                          active
                            ? 'bg-accent font-semibold text-bg'
                            : 'bg-elevated/55 text-sub hover:bg-elevated hover:text-text'
                        )}
                      >
                        {pack.shortLabel}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-[10px]">
                  <span className="font-medium text-sub">Pace</span>
                  <span className="tnum text-faint">{activePaceMeta.hint}</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['chill', 'standard', 'pro'] as ArcadePace[]).map((mode) => {
                    const active = mode === pace
                    const cfg = ARCADE_PACE_CONFIG[mode]
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setPace(mode)}
                        className={cn(
                          'rounded-md py-1 text-[10px] font-medium transition-colors',
                          active
                            ? 'bg-accent font-semibold text-bg'
                            : 'bg-elevated/55 text-sub hover:bg-elevated hover:text-text'
                        )}
                      >
                        {cfg.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Subtle unboxed Goal + Personal Best metadata row */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/45 pt-2.5 text-[10px] text-sub">
              <span className="tnum">
                Lvl {activeRequirement.level} goal: {activeRequirement.minWpm} wpm ·{' '}
                {activeRequirement.minAccuracy}%
              </span>
              {highScore.plays > 0 && (
                <span className="tnum inline-flex items-center gap-1 font-medium text-accent">
                  <Trophy size={10} /> {highScore.bestScore.toLocaleString()}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={start}
              className="btn btn-accent mt-3.5 h-9 w-full justify-center text-xs"
            >
              <Play size={13} /> Start
            </button>
            <p className="mt-2 text-center text-[10px] text-faint">
              Enter or Space to start · Esc to pause
            </p>
          </div>
        )}

        {/* ── PAUSED STATE ─────────────────────────────────────────────────── */}
        {status === 'paused' && (
          <div className="text-center">
            <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-accent">
              Paused
            </div>
            <h2 className="mt-0.5 text-sm font-semibold text-text">{meta.title}</h2>

            <div className="mt-3.5 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={togglePause}
                className="btn btn-accent h-8 justify-center text-xs"
              >
                <Play size={13} /> Resume
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={restart}
                  className="btn h-8 justify-center text-xs"
                >
                  <RotateCcw size={12} /> Restart
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="btn btn-ghost h-8 justify-center text-xs"
                >
                  All games
                </button>
              </div>
            </div>

            <p className="mt-2.5 text-[10px] text-faint">Esc resume · Tab restart</p>
          </div>
        )}

        {/* ── GAME OVER STATE ──────────────────────────────────────────────── */}
        {status === 'gameover' && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-sub">
                {meta.title} · Run complete
              </span>
              {isNewBest && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-accent">
                  <Trophy size={10} /> New best
                </span>
              )}
            </div>

            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <div className="tnum text-3xl font-semibold tracking-tight text-accent">
                {metrics.score.toLocaleString()}
              </div>
              <div className="tnum text-[11px] text-faint">
                Best {highScore.bestScore.toLocaleString()}
              </div>
            </div>

            {/* Unboxed hairline-divided 4-stat telemetry row */}
            <div className="mt-3 grid grid-cols-4 divide-x divide-line/45 border-y border-line/45 py-2 text-center">
              {[
                { label: 'WPM', value: String(metrics.wpm) },
                { label: 'Acc', value: `${metrics.accuracy}%` },
                { label: 'Cleared', value: String(metrics.wordsCleared) },
                { label: 'Combo', value: String(metrics.maxCombo) }
              ].map((stat) => (
                <div key={stat.label} className="px-1">
                  <div className="tnum text-sm font-semibold text-text">{stat.value}</div>
                  <div className="text-[9px] uppercase tracking-[0.12em] text-faint">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>

            {/* Compact level unlock / feedback line */}
            {levelUnlock && (
              <div
                className={cn(
                  'mt-2.5 flex items-center gap-1.5 text-[11px]',
                  levelUnlock.unlocked ? 'font-medium text-accent' : 'text-sub'
                )}
              >
                {levelUnlock.unlocked && <Sparkles size={12} className="shrink-0" />}
                <span className="leading-snug">
                  {levelUnlock.unlocked
                    ? `Level ${levelUnlock.evaluatedLevel} cleared — new profile avatar unlocked.`
                    : `Lvl ${levelUnlock.evaluatedLevel}: ${levelUnlock.reason}`}
                </span>
              </div>
            )}

            <div className="mt-3.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={restart}
                className="btn btn-accent h-9 justify-center text-xs"
              >
                <RotateCcw size={13} /> Play again
              </button>
              <button type="button" onClick={onBack} className="btn h-9 justify-center text-xs">
                All games
              </button>
            </div>

            <p className="mt-2 text-center text-[10px] text-faint">
              {footerHint ? `${footerHint} · ` : ''}Tab restart
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
