/**
 * Shared HUD, stage frame, and Start/Pause/Game Over overlays for all 10 games.
 * Keeps every game visually consistent with TypingZone's themes, fonts, and
 * surfaces profile-avatar level unlock targets and celebrations.
 */

import { useEffect, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  Flame,
  Gauge,
  GraduationCap,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Target,
  Trophy,
  Volume2,
  VolumeX
} from 'lucide-react'
import {
  ARCADE_PACE_CONFIG,
  TRAINING_PACKS,
  type ArcadePace,
  type GameEngineController,
  type GameMeta
} from '../../engine'
import { cn } from '../../lib/utils'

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
    isNewBest,
    isFavorite,
    lastEvent,
    soundEnabled,
    toggleSound,
    toggleFavorite,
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

  const activePackMeta =
    TRAINING_PACKS.find((pack) => pack.id === trainingPack) ?? TRAINING_PACKS[0]
  const activePaceMeta = ARCADE_PACE_CONFIG[pace]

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
  const waveProgress = ((metrics.wordsCleared % 8) / 8) * 100

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-2">
      {/* Subtle Full-Width Top HUD */}
      <header className="relative overflow-hidden rounded-xl border border-line/70 bg-surface/90 px-4 py-2 shadow-[0_6px_20px_-12px_var(--c-shadow-soft)] backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="icon-btn !h-8 !w-8"
              title="Back to Games"
              aria-label="Back to Games"
            >
              <ArrowLeft size={15} />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
                  {meta.accentBadge}
                </span>
                <span className="text-[10px] text-faint">·</span>
                <span className="tnum text-[10px] font-semibold uppercase tracking-[0.14em] text-sub">
                  Wave {metrics.level}
                </span>
              </div>
              <h1 className="text-sm font-semibold text-text">{meta.title}</h1>
            </div>
          </div>

          {/* Live Telemetry */}
          <div className="flex flex-wrap items-center gap-4 sm:gap-5">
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
                  Best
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
                title={soundEnabled ? 'Mute arcade sounds' : 'Enable arcade sounds'}
                aria-label={soundEnabled ? 'Mute sounds' : 'Enable sounds'}
              >
                {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
              </button>
              <button
                type="button"
                onClick={toggleFavorite}
                className={cn('icon-btn !h-8 !w-8', isFavorite && 'text-accent hover:text-accent')}
                title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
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
                  title={status === 'paused' ? 'Resume (Esc)' : 'Pause (Esc)'}
                  aria-label={status === 'paused' ? 'Resume game' : 'Pause game'}
                >
                  {status === 'paused' ? <Play size={14} /> : <Pause size={14} />}
                </button>
              )}
              <button
                type="button"
                onClick={restart}
                className="icon-btn !h-8 !w-8"
                title="Restart (Tab)"
                aria-label="Restart game"
              >
                <RotateCcw size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Subtle Wave Progress Hairline */}
        <div className="absolute inset-x-0 bottom-0 h-[2px] bg-line/40">
          <div
            className="h-full bg-accent transition-all duration-200"
            style={{ width: `${waveProgress}%` }}
          />
        </div>
      </header>

      {/* Full-Screen Playfield Stage (single clean border, impact shake & overdrive aura) */}
      <div
        className={cn(
          'relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-surface/80 transition-all duration-150',
          damageFlash && status === 'playing'
            ? 'translate-x-1 border-error/90 shadow-[inset_0_0_32px_-8px_var(--c-error)]'
            : healFlash && status === 'playing'
              ? 'border-accent shadow-[inset_0_0_32px_-10px_var(--c-accent)]'
              : isOverdrive
                ? 'border-accent/65 shadow-[0_0_24px_-12px_var(--c-accent)]'
                : 'border-line/65'
        )}
      >
        {children}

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

        {/* Idle / Start Overlay */}
        {status === 'idle' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-bg/75 p-6 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl border border-line/80 bg-surface p-6 text-center shadow-[0_20px_50px_-16px_var(--c-shadow)]">
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
                {meta.accentBadge} mode · endless
              </div>
              <h2 className="mt-1 text-xl font-semibold text-text">{meta.title}</h2>
              <p className="mt-1.5 text-xs text-sub">{meta.description}</p>

              <ul className="mt-4 space-y-1.5 rounded-xl border border-line/50 bg-elevated/30 p-3.5 text-left text-[11px] text-sub">
                {meta.rules.map((rule, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <span className="mt-0.5 text-accent">•</span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>

              {/* Educational Vocabulary / Curriculum Pack + Arcade Pace Selector */}
              <div className="mt-3 space-y-2.5 rounded-xl border border-line/55 bg-elevated/25 p-3 text-left">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[10px]">
                    <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.14em] text-sub">
                      <GraduationCap size={12} className="text-accent" /> Training Pack
                    </span>
                    <span className="text-[10px] text-faint">{activePackMeta.label}</span>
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
                            'whitespace-nowrap rounded-lg px-1.5 py-1.5 text-[10px] font-medium transition-colors',
                            active
                              ? 'bg-accent font-semibold text-bg'
                              : 'bg-bg/50 text-sub hover:bg-elevated hover:text-text'
                          )}
                        >
                          {pack.shortLabel}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="border-t border-line/40 pt-2">
                  <div className="mb-1.5 flex items-center justify-between text-[10px]">
                    <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.14em] text-sub">
                      <Gauge size={12} className="text-accent" /> Arcade Pace
                    </span>
                    <span className="tnum text-[10px] text-faint">{activePaceMeta.hint}</span>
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
                            'whitespace-nowrap rounded-lg px-2 py-1.5 text-[10px] font-medium transition-colors',
                            active
                              ? 'bg-accent font-semibold text-bg'
                              : 'bg-bg/50 text-sub hover:bg-elevated hover:text-text'
                          )}
                        >
                          {cfg.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Profile avatar level unlock goal */}
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-accent/25 bg-accent-soft/60 px-3 py-2 text-left text-[10px]">
                <span className="inline-flex items-center gap-1.5 font-medium text-accent">
                  <Target size={12} /> Profile Lvl {activeRequirement.level} (
                  {activeRequirement.tierLabel})
                </span>
                <span className="tnum text-sub">
                  {activeRequirement.minWpm} wpm · {activeRequirement.minAccuracy}% ·{' '}
                  {activeRequirement.minWords}w
                  {activeRequirement.minCombo > 0 ? ` · ${activeRequirement.minCombo}×` : ''}
                </span>
              </div>

              {highScore.plays > 0 && (
                <div className="mt-3 flex items-center justify-center gap-4 text-[11px] text-sub">
                  <span className="inline-flex items-center gap-1 text-accent">
                    <Trophy size={12} /> Best {highScore.bestScore.toLocaleString()}
                  </span>
                  <span className="tnum">{highScore.bestWpm} wpm</span>
                  <span className="tnum">{highScore.bestWords} words</span>
                </div>
              )}

              <button
                type="button"
                onClick={start}
                className="btn btn-accent mt-4 w-full justify-center"
              >
                <Play size={14} /> Start {meta.title}
              </button>
              <p className="mt-2.5 text-[10px] text-faint">
                Press <kbd className="rounded bg-elevated px-1.5 py-0.5 text-sub">Enter</kbd> or{' '}
                <kbd className="rounded bg-elevated px-1.5 py-0.5 text-sub">Space</kbd> to begin
              </p>
            </div>
          </div>
        )}

        {/* Pause Overlay */}
        {status === 'paused' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-bg/70 p-6 backdrop-blur-sm">
            <div className="w-full max-w-xs rounded-2xl border border-line/80 bg-surface p-6 text-center shadow-[0_20px_50px_-16px_var(--c-shadow)]">
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
                Paused
              </div>
              <h2 className="mt-1 text-lg font-semibold text-text">{meta.title}</h2>
              <div className="mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={togglePause}
                  className="btn btn-accent justify-center"
                >
                  <Play size={14} /> Resume
                </button>
                <button type="button" onClick={restart} className="btn justify-center">
                  <RotateCcw size={14} /> Restart
                </button>
                <button type="button" onClick={onBack} className="btn btn-ghost justify-center">
                  Switch game
                </button>
              </div>
              <p className="mt-3 text-[10px] text-faint">Esc to resume · Tab to restart</p>
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {status === 'gameover' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-bg/80 p-6 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl border border-line/80 bg-surface p-6 text-center shadow-[0_20px_50px_-16px_var(--c-shadow)]">
              <div className="flex items-center justify-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-sub">
                  Run complete
                </span>
                {isNewBest && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                    <Trophy size={10} /> New best
                  </span>
                )}
              </div>

              <div className="tnum mt-2 text-4xl font-semibold tracking-tight text-accent">
                {metrics.score.toLocaleString()}
              </div>
              <div className="mt-0.5 text-[11px] text-faint">
                Personal best: {highScore.bestScore.toLocaleString()}
              </div>

              {/* Profile avatar unlock status */}
              {levelUnlock && (
                <div
                  className={cn(
                    'mt-4 rounded-xl border px-3 py-2 text-xs',
                    levelUnlock.unlocked
                      ? 'border-accent/45 bg-accent-soft text-accent'
                      : 'border-line/50 bg-elevated/30 text-sub'
                  )}
                >
                  {levelUnlock.unlocked ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Sparkles size={13} /> Profile Level {levelUnlock.evaluatedLevel} cleared! New
                      avatar unlocked.
                    </span>
                  ) : (
                    <span className="text-[11px]">
                      Profile Level {levelUnlock.evaluatedLevel} (
                      {levelUnlock.requirement.tierLabel}
                      ): {levelUnlock.reason}
                    </span>
                  )}
                </div>
              )}

              <div className="mt-4 grid grid-cols-4 gap-2">
                {[
                  { label: 'WPM', value: String(metrics.wpm) },
                  { label: 'Accuracy', value: `${metrics.accuracy}%` },
                  { label: 'Words', value: String(metrics.wordsCleared) },
                  { label: 'Max combo', value: String(metrics.maxCombo) }
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-line/50 bg-elevated/30 px-2 py-2.5"
                  >
                    <div className="tnum text-base font-semibold text-text">{stat.value}</div>
                    <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-faint">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>

              {/* Educational coaching takeaway */}
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-line/45 bg-elevated/25 px-3 py-2 text-[11px] text-sub">
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap size={13} className="text-accent" />
                  <span>{activePackMeta.label} pack</span>
                </span>
                <span className="tnum text-[10px] text-faint">
                  {metrics.accuracy >= 96
                    ? 'Precision mastery — push speed next run'
                    : metrics.accuracy >= 90
                      ? 'Steady pace — focus on clean first keystrokes'
                      : 'Slow down 10% to lock in muscle memory'}
                </span>
              </div>

              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={restart}
                  className="btn btn-accent flex-1 justify-center"
                >
                  <RotateCcw size={14} /> Play again
                </button>
                <button type="button" onClick={onBack} className="btn flex-1 justify-center">
                  All games
                </button>
              </div>
              <p className="mt-2.5 text-[10px] text-faint">
                {footerHint ? `${footerHint} · ` : ''}Esc pause · Tab restart
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
