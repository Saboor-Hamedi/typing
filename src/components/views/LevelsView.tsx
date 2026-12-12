import { useMemo, useState } from 'react'
import { AlertTriangle, ArrowRight, Check, Lock, Play, Target, Trophy } from 'lucide-react'
import { useLevelProgress } from '../../context/LevelProgressContext'
import { LEVELS, LEVEL_COUNT, levelTier, type LevelDefinition } from '../../lib/levels'
import { cn } from '../../lib/utils'
import type { LevelRecord } from '../../types'
import LevelArt from '../levels/LevelArt'
import ProgressBar from '../levels/ProgressBar'

interface LevelsViewProps {
  onPlay: (level: LevelDefinition) => void
}

type TierFilter = 'all' | 'Foundation' | 'Momentum' | 'Mastery'

const TIER_FILTERS: { id: TierFilter; label: string; range: string }[] = [
  { id: 'all', label: 'All', range: '1–30' },
  { id: 'Foundation', label: 'Foundation', range: '1–10' },
  { id: 'Momentum', label: 'Momentum', range: '11–20' },
  { id: 'Mastery', label: 'Mastery', range: '21–30' }
]

function LevelCard({
  level,
  record,
  unlocked,
  next,
  onPlay
}: {
  level: LevelDefinition
  record?: LevelRecord
  unlocked: boolean
  next: boolean
  onPlay: (level: LevelDefinition) => void
}) {
  const completed = Boolean(record?.completed_at) && !record?.tampered
  const accuracy = record?.best_accuracy ? `${record.best_accuracy.toFixed(1)}%` : '—'
  const wpm = record?.best_wpm ? `${Math.round(record.best_wpm)} wpm` : '—'

  return (
    <button
      type="button"
      disabled={!unlocked}
      onClick={() => onPlay(level)}
      aria-label={`Level ${level.level}, ${levelTier(level.level)}, ${
        completed ? 'completed' : unlocked ? 'ready' : 'locked'
      }`}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-2xl border text-left transition-all duration-200',
        unlocked
          ? 'border-line/70 bg-surface/80 hover:-translate-y-1 hover:border-accent/70 hover:shadow-2xl hover:shadow-black/40'
          : 'cursor-not-allowed border-line/35 bg-elevated/10 opacity-65',
        next && 'border-accent/80 ring-1 ring-accent/40'
      )}
    >
      <div className="relative aspect-square w-full overflow-hidden bg-bg/60">
        <LevelArt
          level={level}
          locked={!unlocked}
          eager={level.level <= 5}
          className={cn(
            'transition-transform duration-500',
            unlocked ? 'group-hover:scale-105' : 'grayscale'
          )}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-bg/90 via-transparent to-bg/25" />

        <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
          <span className="rounded-full border border-white/10 bg-bg/85 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-text backdrop-blur">
            Lv {level.level}
          </span>
          {completed && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-black shadow-lg">
              <Check size={12} strokeWidth={3} />
            </span>
          )}
          {next && !completed && (
            <span className="rounded-full bg-accent px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.12em] text-black">
              Next
            </span>
          )}
        </div>

        <span className="absolute right-2.5 top-2.5 rounded-full border border-white/10 bg-bg/75 px-2 py-0.5 text-[8px] font-semibold uppercase tracking-[0.12em] text-sub backdrop-blur">
          {levelTier(level.level)}
        </span>

        {!unlocked && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-bg/60 backdrop-blur-[2px]">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line/60 bg-bg/85 text-sub">
              <Lock size={15} />
            </span>
            <span className="rounded-full bg-bg/80 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-sub">
              Clear lv {level.level - 1}
            </span>
          </div>
        )}

        {unlocked && (
          <span className="absolute bottom-2.5 right-2.5 flex h-8 w-8 translate-y-1 items-center justify-center rounded-full bg-accent text-black opacity-0 shadow-lg transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
            <Play size={14} fill="currentColor" />
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3.5">
        <div className="truncate text-[12px] font-semibold text-text">{level.name}</div>
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="text-[10px] font-medium capitalize text-sub">{level.difficulty}</span>
          <span className="tnum text-[10px] text-faint">{level.wordCount} words</span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-line/40 pt-2.5">
          <div>
            <div className="text-[8px] font-semibold uppercase tracking-[0.14em] text-faint">
              goal
            </div>
            <div className="tnum mt-0.5 text-[11px] font-semibold text-text">
              {level.targetWpm} wpm
            </div>
            <div className="tnum text-[10px] text-sub">{level.targetAccuracy}%</div>
          </div>
          <div className="text-right">
            <div className="text-[8px] font-semibold uppercase tracking-[0.14em] text-faint">
              best
            </div>
            <div className="tnum mt-0.5 text-[11px] font-semibold text-accent">{wpm}</div>
            <div className="tnum text-[10px] text-sub">{accuracy}</div>
          </div>
        </div>
      </div>
    </button>
  )
}

export default function LevelsView({ onPlay }: LevelsViewProps) {
  const {
    levels,
    byLevel,
    tamperedLevels,
    completedCount,
    remainingCount,
    progress,
    currentLevel
  } = useLevelProgress()
  const [tierFilter, setTierFilter] = useState<TierFilter>('all')
  const nextLevel = currentLevel

  const visibleLevels = useMemo(
    () =>
      tierFilter === 'all'
        ? LEVELS
        : LEVELS.filter((level) => levelTier(level.level) === tierFilter),
    [tierFilter]
  )

  return (
    <div className="mx-auto w-full max-w-[1160px]">
      <div className="fade-up flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
            level path
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text sm:text-3xl">
            Thirty levels. One clear goal at a time.
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-sub">
            Levels 1–10 stay gentle, then each tier adds longer words, punctuation, numbers, and
            faster targets. Progress is encrypted locally with tamper detection.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-line/60 bg-surface/80 px-4 py-2.5 text-right">
            <div className="text-[9px] font-medium uppercase tracking-[0.16em] text-faint">
              completed
            </div>
            <div className="tnum mt-0.5 text-xl font-semibold text-accent">
              {completedCount}/{LEVEL_COUNT}
            </div>
          </div>
          <button className="btn btn-accent" onClick={() => onPlay(nextLevel)}>
            Continue Lv {nextLevel.level} <ArrowRight size={15} />
          </button>
        </div>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <ProgressBar value={progress} className="flex-1" />
        <span className="tnum rounded-full border border-line/60 bg-surface px-2.5 py-0.5 text-[10px] font-semibold text-sub">
          {progress}%
        </span>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] uppercase tracking-[0.14em] text-faint">
          <span className="flex items-center gap-1.5">
            <Trophy size={13} className="text-accent" /> {completedCount} cleared
          </span>
          <span className="flex items-center gap-1.5">
            <Target size={13} className="text-accent" /> {remainingCount} remaining
          </span>
          <span className="flex items-center gap-1.5">
            <Lock size={13} /> next: level {nextLevel.level} · {nextLevel.name}
          </span>
        </div>

        <div className="seg max-w-full overflow-x-auto" role="tablist" aria-label="Filter levels by tier">
          {TIER_FILTERS.map((tier) => (
            <button
              key={tier.id}
              type="button"
              role="tab"
              aria-selected={tierFilter === tier.id}
              data-active={tierFilter === tier.id}
              onClick={() => setTierFilter(tier.id)}
              className="pill !px-3 !py-1 !text-[11px]"
            >
              {tier.label}
              <span className="tnum opacity-65">{tier.range}</span>
            </button>
          ))}
        </div>
      </div>

      {tamperedLevels.length > 0 && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2.5 rounded-xl border border-error/35 bg-error/10 px-4 py-3 text-xs text-error"
        >
          <AlertTriangle size={15} className="shrink-0" />
          <span>
            Encrypted progress integrity check failed for level
            {tamperedLevels.length > 1 ? 's' : ''} {tamperedLevels.join(', ')}. Affected levels stay
            locked until restored.
          </span>
        </div>
      )}

      {levels === null ? (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:gap-3.5 xl:grid-cols-5">
          {Array.from({ length: 10 }, (_, index) => (
            <div
              key={index}
              className="h-[270px] animate-pulse rounded-2xl border border-line/35 bg-elevated/20"
            />
          ))}
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:gap-3.5 xl:grid-cols-5">
          {visibleLevels.map((level) => {
            const record = byLevel.get(level.level)
            const tampered = Boolean(record?.tampered)
            const completed = Boolean(record?.completed_at) && !tampered
            const prevRecord = byLevel.get(level.level - 1)
            const prevCompleted = Boolean(prevRecord?.completed_at) && !prevRecord?.tampered
            const unlocked = !tampered && (level.level === 1 || completed || prevCompleted)
            return (
              <LevelCard
                key={level.level}
                level={level}
                record={record}
                unlocked={unlocked}
                next={nextLevel.level === level.level}
                onPlay={onPlay}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
