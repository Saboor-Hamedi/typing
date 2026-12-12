import { ArrowRight, Check, Lock, Play, Target, Trophy } from 'lucide-react'
import { useLevelProgress } from '../../context/LevelProgressContext'
import { LEVELS, LEVEL_COUNT, levelTier, type LevelDefinition } from '../../lib/levels'
import { cn } from '../../lib/utils'
import type { LevelRecord } from '../../types'
import LevelArt from '../levels/LevelArt'
import ProgressBar from '../levels/ProgressBar'

interface LevelsViewProps {
  onPlay: (level: LevelDefinition) => void
}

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
  const completed = Boolean(record?.completed_at)
  const accuracy = record?.best_accuracy ? `${record.best_accuracy.toFixed(1)}%` : '—'
  const wpm = record?.best_wpm ? Math.round(record.best_wpm) : '—'

  return (
    <button
      type="button"
      disabled={!unlocked}
      onClick={() => onPlay(level)}
      aria-label={`Level ${level.level}, ${levelTier(level.level)}, ${
        completed ? 'completed' : unlocked ? 'ready' : 'locked'
      }`}
      className={cn(
        'group relative overflow-hidden rounded-xl border text-left transition-all duration-200',
        unlocked
          ? 'border-line/60 bg-elevated/20 hover:-translate-y-1 hover:border-accent/60 hover:shadow-2xl hover:shadow-black/30'
          : 'cursor-not-allowed border-line/30 bg-elevated/10 opacity-60',
        next && 'border-accent/70 ring-1 ring-accent/40'
      )}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-bg/60">
        <LevelArt
          level={level}
          locked={!unlocked}
          className={cn(
            'transition-transform duration-500',
            unlocked ? 'group-hover:scale-105' : 'grayscale'
          )}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/10 to-transparent" />

        <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
          <span className="rounded-md bg-bg/80 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-text backdrop-blur">
            Level {level.level}
          </span>
          {completed && (
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-black shadow-lg">
              <Check size={13} strokeWidth={3} />
            </span>
          )}
        </div>

        <span className="absolute right-2.5 top-2.5 rounded-md bg-bg/70 px-2 py-1 text-[9px] font-medium uppercase tracking-[0.12em] text-sub backdrop-blur">
          {levelTier(level.level)}
        </span>

        {!unlocked && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-bg/60 backdrop-blur-[2px]">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-bg/80 text-sub">
              <Lock size={16} />
            </span>
            <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-faint">
              Clear level {level.level - 1}
            </span>
          </div>
        )}

        {unlocked && (
          <span className="absolute bottom-2.5 right-2.5 flex h-8 w-8 translate-y-1 items-center justify-center rounded-full bg-accent text-black opacity-0 shadow-lg transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
            <Play size={14} fill="currentColor" />
          </span>
        )}
      </div>

      <div className="p-3">
        <div className="truncate text-[12px] font-semibold text-text">{level.name}</div>
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="text-[10px] font-medium text-sub">{level.difficulty}</span>
          <span className="tnum text-[10px] text-faint">{level.wordCount} words</span>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2 border-t border-line/30 pt-2">
          <div>
            <div className="text-[9px] uppercase tracking-[0.12em] text-faint">goal</div>
            <div className="tnum mt-0.5 text-[11px] font-medium text-text">
              {level.targetWpm} wpm
            </div>
            <div className="tnum text-[10px] text-sub">{level.targetAccuracy}%</div>
          </div>
          <div>
            <div className="text-[9px] uppercase tracking-[0.12em] text-faint">best</div>
            <div className="tnum mt-0.5 text-[11px] font-medium text-accent">{wpm} wpm</div>
            <div className="tnum text-[10px] text-sub">{accuracy}</div>
          </div>
        </div>
      </div>
    </button>
  )
}

export default function LevelsView({ onPlay }: LevelsViewProps) {
  const { levels, byLevel, completedCount, remainingCount, progress, currentLevel } =
    useLevelProgress()
  const nextLevel = currentLevel

  return (
    <div className="mx-auto w-full max-w-[1120px]">
      <div className="fade-up flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
            level path
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-text">
            Thirty levels. One clear goal at a time.
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-sub">
            Levels 1–10 stay gentle, then each tier adds longer words, punctuation, numbers, and
            faster targets. Clear the goal to unlock the next image.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-line/60 bg-elevated/20 px-4 py-3 text-right">
            <div className="text-[9px] font-medium uppercase tracking-[0.16em] text-faint">
              completed
            </div>
            <div className="tnum mt-0.5 text-xl font-semibold text-accent">
              {completedCount}/{LEVEL_COUNT}
            </div>
          </div>
          <button className="btn btn-accent" onClick={() => onPlay(nextLevel)}>
            Continue <ArrowRight size={15} />
          </button>
        </div>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <ProgressBar value={progress} className="flex-1" />
        <span className="tnum text-[11px] text-faint">{progress}%</span>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] uppercase tracking-[0.14em] text-faint">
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

      {levels === null ? (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 10 }, (_, index) => (
            <div
              key={index}
              className="h-[230px] animate-pulse rounded-xl border border-line/30 bg-elevated/20"
            />
          ))}
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {LEVELS.map((level) => {
            const record = byLevel.get(level.level)
            const completed = Boolean(record?.completed_at)
            const unlocked =
              level.level === 1 || completed || Boolean(byLevel.get(level.level - 1)?.completed_at)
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
