/**
 * Sidebar Profile Avatar button & popover.
 * Displays the user's equipped profile avatar and lets them freely switch
 * between Level 1 (starter) and any unlocked level avatar — once unlocked,
 * an avatar stays permanently yours.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronRight, Lock, Pencil, Target, Trophy, User, X } from 'lucide-react'
import { useLevelProgress } from '../../context/LevelProgressContext'
import {
  loadUserProfile,
  saveUserProfile,
  subscribeDataChange,
  type UserProfile
} from '../../lib/dataBus'
import { LEVELS, LEVEL_COUNT, getLevel, levelTier } from '../../lib/levels'
import { cn } from '../../lib/utils'
import LevelArt from '../levels/LevelArt'
import ProgressBar from '../levels/ProgressBar'

const AVATAR_KEY = 'tz.selectedAvatarLevel'

function readSavedAvatar(): number | null {
  try {
    const raw = localStorage.getItem(AVATAR_KEY)
    if (!raw) return null
    const parsed = Number(raw)
    return Number.isInteger(parsed) && parsed >= 1 && parsed <= LEVEL_COUNT ? parsed : null
  } catch {
    return null
  }
}

export default function ProfileMenu({
  active = false,
  onOpenProfile,
  onOpenLevels
}: {
  active?: boolean
  onOpenProfile?: () => void
  onOpenLevels: () => void
}) {
  const { currentLevel, currentRecord, byLevel, completedCount, remainingCount, progress } =
    useLevelProgress()
  const [open, setOpen] = useState(false)
  const [profile, setProfile] = useState<UserProfile>(() => loadUserProfile())
  const [renaming, setRenaming] = useState(false)
  const [draftName, setDraftName] = useState(profile.displayName)
  const [selectedLevelNum, setSelectedLevelNum] = useState<number | null>(() => readSavedAvatar())
  const rootRef = useRef<HTMLDivElement>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    return subscribeDataChange(['profile'], () => {
      setProfile(loadUserProfile())
    })
  }, [])

  useEffect(() => {
    if (!renaming) return
    nameInputRef.current?.focus()
    nameInputRef.current?.select()
  }, [renaming])

  useEffect(() => {
    if (!open) {
      setRenaming(false)
      return
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (renaming) {
          setRenaming(false)
        } else {
          setOpen(false)
        }
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, renaming])

  const startRename = () => {
    setDraftName(profile.displayName)
    setRenaming(true)
  }

  const commitRename = () => {
    const trimmed = draftName.trim()
    if (trimmed) {
      const saved = saveUserProfile({ displayName: trimmed })
      setProfile(saved)
    }
    setRenaming(false)
  }

  // Level 1 is always available as starter, plus every completed (non-tampered) level
  const unlockedLevels = useMemo(() => {
    const set = new Set<number>([1])
    for (const def of LEVELS) {
      const rec = byLevel.get(def.level)
      if (rec?.completed_at && !rec.tampered) {
        set.add(def.level)
      }
    }
    return set
  }, [byLevel])

  // Equip the user's chosen unlocked avatar, or fall back to their current active level
  const equippedLevel = useMemo(() => {
    if (selectedLevelNum && unlockedLevels.has(selectedLevelNum)) {
      return getLevel(selectedLevelNum)
    }
    return currentLevel
  }, [selectedLevelNum, unlockedLevels, currentLevel])

  const equipAvatar = (levelNum: number) => {
    if (!unlockedLevels.has(levelNum)) return
    setSelectedLevelNum(levelNum)
    try {
      localStorage.setItem(AVATAR_KEY, String(levelNum))
    } catch {
      // ignore storage errors
    }
  }

  const allComplete = remainingCount === 0
  const hasBest = Boolean(currentRecord?.best_wpm && currentRecord.best_wpm > 0)

  return (
    <div ref={rootRef} className="relative flex items-center justify-center">
      {active && (
        <>
          <span className="absolute -top-[9px] inset-x-2 h-[2px] rounded-b bg-accent sm:hidden" />
          <span className="absolute inset-y-1.5 -left-[13px] hidden w-[2.5px] rounded-r bg-gradient-to-t from-accent/30 via-accent to-accent/30 sm:block" />
        </>
      )}
      <button
        type="button"
        title={`${profile.displayName} · Lv.${currentLevel.level} ${currentLevel.name}`}
        aria-label={`Profile: ${profile.displayName} (Level ${currentLevel.level})`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-current={active ? 'page' : undefined}
        onClick={() => setOpen((value) => !value)}
        className="group relative flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <span
          className={cn(
            'relative block h-9 w-9 overflow-hidden rounded-full transition-all',
            active
              ? 'ring-2 ring-accent shadow-[0_0_16px_-4px_var(--c-accent)]'
              : 'ring-1 ring-line/80 group-hover:ring-accent/70'
          )}
        >
          <LevelArt level={equippedLevel} eager />
          <span className="absolute inset-0 rounded-full ring-1 ring-inset ring-white/10" />
        </span>
        <span className="tnum absolute -bottom-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full border border-bg bg-accent px-1 text-[8px] font-bold text-bg">
          {equippedLevel.level}
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Profile and unlocked avatars"
          className="pop-in absolute bottom-full right-0 z-50 mb-3 w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl border border-line/75 bg-surface/95 p-4 text-left shadow-[0_18px_48px_-14px_var(--c-shadow)] backdrop-blur-xl sm:bottom-0 sm:left-full sm:right-auto sm:mb-0 sm:ml-3"
        >
          {/* Active Equipped Profile Header with Instant Rename */}
          <div className="flex items-center gap-3">
            <span className="block h-12 w-12 shrink-0 overflow-hidden rounded-full ring-2 ring-accent/45">
              <LevelArt level={equippedLevel} eager />
            </span>
            <div className="min-w-0 flex-1">
              {renaming ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    commitRename()
                  }}
                  className="flex items-center gap-1"
                >
                  <input
                    ref={nameInputRef}
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    maxLength={48}
                    aria-label="Display name"
                    className="min-w-0 flex-1 rounded-md border border-accent bg-bg px-2 py-0.5 text-xs font-semibold text-text outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Save name"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-accent text-bg hover:opacity-90"
                  >
                    <Check size={12} />
                  </button>
                  <button
                    type="button"
                    aria-label="Cancel rename"
                    onClick={() => setRenaming(false)}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-line/70 text-sub hover:text-text"
                  >
                    <X size={12} />
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={startRename}
                    title="Click to rename"
                    className="group/name flex min-w-0 items-center gap-1.5 text-left"
                  >
                    <span className="truncate text-[13px] font-semibold text-text group-hover/name:text-accent">
                      {profile.displayName}
                    </span>
                    <Pencil
                      size={11}
                      className="shrink-0 text-faint transition-colors group-hover/name:text-accent"
                    />
                  </button>
                </div>
              )}
              <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-sub">
                <span className="font-medium text-accent">
                  Lv.{currentLevel.level} {currentLevel.name}
                </span>
                <span className="text-faint">·</span>
                <span>{levelTier(currentLevel.level)}</span>
              </div>
              <div className="mt-0.5 text-[10px] text-faint">
                @{profile.handle} · {unlockedLevels.size}/{LEVEL_COUNT} avatars
              </div>
            </div>
          </div>

          {/* Overall Progress */}
          <div className="mt-3 flex items-center justify-between gap-2 text-[10px] text-sub">
            <span className="tnum font-medium">
              {completedCount}/{LEVEL_COUNT} levels completed
            </span>
            <span className="tnum rounded-full bg-elevated px-2 py-0.5 text-[9px] font-semibold text-sub">
              {progress}%
            </span>
          </div>
          <ProgressBar value={progress} className="mt-1.5" />

          {/* Current Next-Level Goal */}
          {!allComplete && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-line/55 bg-elevated/35 px-3 py-2 text-[10px]">
              <span className="flex min-w-0 items-center gap-1.5 text-sub">
                <Target size={12} className="shrink-0 text-accent" />
                <span className="tnum truncate">
                  Lvl {currentLevel.level}: {currentLevel.targetWpm} wpm ·{' '}
                  {currentLevel.targetAccuracy}%
                </span>
              </span>
              <span className="tnum shrink-0 rounded-full border border-accent/30 bg-accent-soft px-2 py-0.5 text-[9px] font-semibold text-accent">
                {hasBest ? `Best ${Math.round(currentRecord!.best_wpm)} wpm` : 'Unlockable'}
              </span>
            </div>
          )}

          {/* Owned / Unlocked Avatar Picker (stays open when clicked) */}
          <div className="mt-3.5">
            <div className="mb-2 flex items-center justify-between text-[9px] font-semibold uppercase tracking-[0.16em] text-faint">
              <span>Your Avatars (click to equip)</span>
              <span className="tnum text-sub">{unlockedLevels.size} owned</span>
            </div>
            <div className="grid max-h-44 grid-cols-5 gap-1.5 overflow-y-auto pr-1">
              {LEVELS.map((def) => {
                const owned = unlockedLevels.has(def.level)
                const active = equippedLevel.level === def.level
                return (
                  <button
                    key={def.level}
                    type="button"
                    disabled={!owned}
                    onClick={() => equipAvatar(def.level)}
                    title={
                      owned
                        ? `${def.level}. ${def.name} (Owned — click to equip)`
                        : `${def.level}. ${def.name} (Locked — beat Level ${def.level} to unlock)`
                    }
                    className={cn(
                      'relative aspect-square overflow-hidden rounded-lg border transition-colors',
                      active
                        ? 'border-accent ring-1 ring-accent'
                        : owned
                          ? 'cursor-pointer border-line/70 hover:border-accent/60'
                          : 'cursor-not-allowed border-line/40 opacity-50'
                    )}
                  >
                    <LevelArt level={def} locked={!owned} />
                    {!owned && (
                      <span className="absolute inset-0 flex items-center justify-center bg-bg/55">
                        <Lock size={11} className="text-sub" />
                      </span>
                    )}
                    {active && (
                      <span className="absolute bottom-0.5 right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-accent text-bg">
                        <Check size={9} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-3.5 flex gap-2">
            {onOpenProfile && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onOpenProfile()
                }}
                className="btn btn-accent flex-1 justify-center !py-2 !text-[11px]"
              >
                <User size={13} /> Profile
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onOpenLevels()
              }}
              className="btn flex-1 justify-center !py-2 !text-[11px]"
            >
              <Trophy size={13} /> Levels <ChevronRight size={13} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
