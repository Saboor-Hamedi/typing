import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Camera, ChevronRight, Lock, RotateCcw, Trophy } from 'lucide-react'
import { useLevelProgress } from '../../context/LevelProgressContext'
import { useSettings } from '../../context/SettingsContext'
import { LEVELS, LEVEL_COUNT } from '../../lib/levels'
import { cn } from '../../lib/utils'
import LevelArt from '../levels/LevelArt'
import ProgressBar from '../levels/ProgressBar'
import SafeImage from '../ui/SafeImage'

export default function ProfileMenu({ onOpenLevels }: { onOpenLevels: () => void }) {
  const { settings, update } = useSettings()
  const { currentLevel, currentRecord, completedCount, remainingCount, progress } =
    useLevelProgress()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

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

  const avatarSrc = settings.profileImage || undefined
  const upcoming = LEVELS[currentLevel.level]
  const allComplete = remainingCount === 0

  const onPickImage = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      try {
        const size = 160
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        const scale = Math.max(size / image.width, size / image.height)
        const width = image.width * scale
        const height = image.height * scale
        ctx.drawImage(image, (size - width) / 2, (size - height) / 2, width, height)
        update({ profileImage: canvas.toDataURL('image/webp', 0.82) })
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    image.onerror = () => URL.revokeObjectURL(url)
    image.src = url
  }

  return (
    <div ref={rootRef} className="relative flex items-center justify-center">
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickImage} />
      <button
        type="button"
        aria-label={`Profile and level ${currentLevel.level} progress`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="group relative flex h-11 w-11 items-center justify-center rounded-full transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <span className="relative block h-9 w-9 overflow-hidden rounded-full ring-1 ring-line/80 transition-shadow group-hover:ring-accent/70 group-hover:shadow-[0_0_18px_rgba(0,0,0,0.35)]">
          <SafeImage
            src={avatarSrc}
            alt=""
            className="h-full w-full object-cover"
            loading="lazy"
            decoding="async"
            fallback={<LevelArt level={currentLevel} />}
          />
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
          className="absolute bottom-0 left-full z-50 ml-3 w-72 rounded-xl border border-line/60 bg-bg/95 p-3 text-left shadow-2xl shadow-black/40 backdrop-blur-xl"
        >
          <div className="flex items-center gap-2.5">
            <span className="block h-11 w-11 shrink-0 overflow-hidden rounded-lg ring-1 ring-line/50">
              <SafeImage
                src={avatarSrc}
                alt=""
                className="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
                fallback={<LevelArt level={currentLevel} />}
              />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[8px] font-semibold uppercase tracking-[0.16em] text-accent">
                {allComplete ? 'path complete' : 'level in progress'}
              </div>
              <div className="mt-0.5 truncate text-[12px] font-semibold text-text">
                {currentLevel.level}. {currentLevel.name}
              </div>
              <div className="text-[10px] text-sub">
                {currentLevel.difficulty} · {currentLevel.wordCount} words
              </div>
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              title="Change profile photo"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sub transition-colors hover:bg-elevated/50 hover:text-text"
            >
              <Camera size={14} />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between text-[10px] text-sub">
            <span className="tnum">
              {completedCount}/{LEVEL_COUNT} completed
            </span>
            <span className="tnum">{remainingCount} remaining</span>
          </div>
          <ProgressBar value={progress} className="mt-1.5" />
          <div className="mt-2 flex items-center justify-between text-[10px]">
            <span className="text-faint">
              goal {currentLevel.targetWpm} wpm · {currentLevel.targetAccuracy}%
            </span>
            <span className="tnum text-accent">
              {currentRecord?.best_wpm ? `${Math.round(currentRecord.best_wpm)} best` : 'new'}
            </span>
          </div>

          {upcoming && (
            <div className="mt-3 flex items-center gap-2.5 rounded-lg border border-line/40 bg-elevated/20 p-2">
              <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md">
                <LevelArt level={upcoming} locked />
                <div className="absolute inset-0 flex items-center justify-center bg-bg/55">
                  <Lock size={13} className="text-text" />
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[8px] font-semibold uppercase tracking-[0.14em] text-faint">
                  next up · locked
                </div>
                <div className="truncate text-[11px] font-medium text-text">
                  {upcoming.level}. {upcoming.name}
                </div>
              </div>
            </div>
          )}

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onOpenLevels()
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-[10px] font-semibold text-black transition-opacity hover:opacity-90"
            >
              <Trophy size={12} /> View levels <ChevronRight size={12} />
            </button>
            {settings.profileImage && (
              <button
                type="button"
                onClick={() => update({ profileImage: null })}
                title="Reset profile photo"
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-lg text-faint transition-colors',
                  'hover:bg-elevated/50 hover:text-text'
                )}
              >
                <RotateCcw size={12} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
