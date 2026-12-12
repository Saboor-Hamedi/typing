import { useEffect, useRef, useState } from 'react'
import { ChevronRight, Lock, Target, Trophy } from 'lucide-react'
import { useLevelProgress } from '../../context/LevelProgressContext'
import { LEVELS, LEVEL_COUNT, levelTier } from '../../lib/levels'
import LevelArt from '../levels/LevelArt'
import ProgressBar from '../levels/ProgressBar'

export default function ProfileMenu({ onOpenLevels }: { onOpenLevels: () => void }) {
  const { currentLevel, currentRecord, completedCount, remainingCount, progress } =
    useLevelProgress()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const upcoming = LEVELS[currentLevel.level]
  const allComplete = remainingCount === 0
  const hasBest = Boolean(currentRecord?.best_wpm && currentRecord.best_wpm > 0)

  return (
    <div ref={rootRef} className="relative flex items-center justify-center">
      <button
        type="button"
        aria-label={`Profile and level ${currentLevel.level} progress`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="group relative flex h-11 w-11 items-center justify-center rounded-full transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <span className="relative block h-9 w-9 overflow-hidden rounded-full ring-1 ring-line/80 transition-shadow group-hover:ring-accent/70 group-hover:shadow-[0_0_18px_rgba(0,0,0,0.35)]">
          <LevelArt level={currentLevel} eager />
          <span className="absolute inset-0 rounded-full ring-1 ring-inset ring-white/10" />
        </span>
        <span className="tnum absolute -bottom-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full border border-bg bg-accent px-1 text-[8px] font-bold text-black">
          {currentLevel.level}
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Profile and level progress"
          className="pop-in absolute bottom-full right-0 z-50 mb-3 w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl border border-line/70 bg-surface/95 p-3.5 text-left shadow-2xl shadow-black/45 backdrop-blur-xl sm:bottom-0 sm:left-full sm:right-auto sm:mb-0 sm:ml-3"
        >
          <div className="flex items-center gap-3">
            <span className="block h-12 w-12 shrink-0 overflow-hidden rounded-xl ring-1 ring-line/60">
              <LevelArt level={currentLevel} eager />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-accent">
                <span>{allComplete ? 'Path complete' : 'Active level'}</span>
                <span className="text-faint">·</span>
                <span className="text-sub">{levelTier(currentLevel.level)}</span>
              </div>
              <div className="mt-0.5 truncate text-[13px] font-semibold text-text">
                {currentLevel.level}. {currentLevel.name}
              </div>
              <div className="mt-0.5 text-[10px] text-sub">
                {currentLevel.difficulty} · {currentLevel.wordCount} words
              </div>
            </div>
          </div>

          <div className="mt-3.5 flex items-center justify-between gap-2 text-[10px] text-sub">
            <span className="tnum font-medium">
              {completedCount}/{LEVEL_COUNT} completed
            </span>
            <span className="tnum rounded-full bg-elevated px-2 py-0.5 text-[9px] font-semibold text-sub">
              {progress}%
            </span>
          </div>
          <ProgressBar value={progress} className="mt-2" />

          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-line/50 bg-elevated/35 px-3 py-2 text-[10px]">
            <span className="flex min-w-0 items-center gap-1.5 text-sub">
              <Target size={12} className="shrink-0 text-accent" />
              <span className="tnum truncate">
                Goal {currentLevel.targetWpm} wpm · {currentLevel.targetAccuracy}%
              </span>
            </span>
            <span className="tnum shrink-0 rounded-full border border-accent/30 bg-accent-soft px-2.5 py-0.5 text-[9px] font-semibold text-accent">
              {hasBest ? `Best ${Math.round(currentRecord!.best_wpm)} wpm` : 'Not tried'}
            </span>
          </div>

          {upcoming && (
            <div className="mt-3 flex items-center gap-3 rounded-xl border border-line/40 bg-elevated/20 p-2.5">
              <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg ring-1 ring-line/40">
                <LevelArt level={upcoming} locked />
                <div className="absolute inset-0 flex items-center justify-center bg-bg/55">
                  <Lock size={13} className="text-text" />
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[8px] font-semibold uppercase tracking-[0.14em] text-faint">
                  Next up · locked
                </div>
                <div className="mt-0.5 truncate text-[11px] font-medium text-text">
                  {upcoming.level}. {upcoming.name}
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onOpenLevels()
            }}
            className="mt-3.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-[11px] font-semibold text-black transition-all hover:brightness-105"
          >
            <Trophy size={13} /> View all levels <ChevronRight size={13} />
          </button>
        </div>
      )}
    </div>
  )
}
