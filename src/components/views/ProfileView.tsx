import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  Camera,
  Check,
  Flame,
  Gamepad2,
  History,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Lock,
  Pencil,
  Play,
  Star,
  Target,
  Trophy,
  X
} from 'lucide-react'
import defaultCoverImg from '../../assets/images/profile_cover_desk_1797180390228.jpg'
import { useLevelProgress } from '../../context/LevelProgressContext'
import { loadGameScores, syncGameScoresFromDb, type GameHighScore, type GameId } from '../../engine'
import { paginateArray, useInfiniteScroll, type InfiniteScrollPage } from '../../hooks/useInfiniteScroll'
import { getHistoryPage, getKeyStats, getLevels, getMissedWords, getStats } from '../../lib/api'
import {
  loadUserProfile,
  saveUserProfile,
  subscribeDataChange,
  type UserProfile
} from '../../lib/dataBus'
import { LEVELS, LEVEL_COUNT, getLevel, levelTier } from '../../lib/levels'
import { cn, formatDuration, timeAgo } from '../../lib/utils'
import type { HistoryStats, KeyStatRecord, LevelRecord, MissedWordRecord, TestResult } from '../../types'
import { GAMES } from '../games/registry'
import LevelArt from '../levels/LevelArt'
import ProgressBar from '../levels/ProgressBar'
import InfiniteScrollFooter from '../ui/InfiniteScrollFooter'

const AVATAR_KEY = 'tz.selectedAvatarLevel'

interface ProfileViewProps {
  onOpenLevels: () => void
  onOpenGames: () => void
  onPracticeWeakKeys: (keys: string[]) => void
  onPracticeMissedWords: (words: string[]) => void
}

type ProfileTableTab = 'tests' | 'games' | 'ranks' | 'skills'

interface GameSummaryRow {
  gameId: GameId
  title: string
  category: string
  score: GameHighScore
}

type ProfileRow =
  | { kind: 'tests'; id: number; data: TestResult }
  | { kind: 'games'; id: GameId; data: GameSummaryRow }
  | { kind: 'ranks'; id: number; data: LevelRecord }

const EMPTY_STATS: HistoryStats = {
  total_tests: 0,
  avg_wpm: 0,
  best_wpm: 0,
  avg_accuracy: 0,
  avg_consistency: 0,
  total_seconds: 0,
  total_words: 0,
  current_streak: 0,
  longest_streak: 0,
  today_tests: 0
}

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

export default function ProfileView({
  onOpenLevels,
  onOpenGames,
  onPracticeWeakKeys,
  onPracticeMissedWords
}: ProfileViewProps) {
  const { currentLevel, currentRecord, byLevel, completedCount, remainingCount, progress } =
    useLevelProgress()

  const [profile, setProfile] = useState<UserProfile>(() => loadUserProfile())
  const [selectedAvatar, setSelectedAvatar] = useState<number | null>(() => readSavedAvatar())
  const [stats, setStats] = useState<HistoryStats>(EMPTY_STATS)
  const [gameScores, setGameScores] = useState(() => loadGameScores())
  const [keyStats, setKeyStats] = useState<KeyStatRecord[]>([])
  const [missedWords, setMissedWords] = useState<MissedWordRecord[]>([])
  const [activeTab, setActiveTab] = useState<ProfileTableTab>('tests')
  const [liveTick, setLiveTick] = useState(0)

  // Profile editor + Inline Name Rename + Avatar picker UI states
  const [editingProfile, setEditingProfile] = useState(false)
  const [quickRenaming, setQuickRenaming] = useState(false)
  const [quickNameDraft, setQuickNameDraft] = useState(profile.displayName)
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false)
  const [draftName, setDraftName] = useState(profile.displayName)
  const [draftHandle, setDraftHandle] = useState(profile.handle)
  const [draftBio, setDraftBio] = useState(profile.bio)
  const [draftGoal, setDraftGoal] = useState(String(profile.goalWpm))
  const [coverFailed, setCoverFailed] = useState(false)

  const quickNameInputRef = useRef<HTMLInputElement | null>(null)
  const coverInputRef = useRef<HTMLInputElement | null>(null)
  const tableScrollRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!quickRenaming) return
    quickNameInputRef.current?.focus()
    quickNameInputRef.current?.select()
  }, [quickRenaming])

  const refreshLiveSnapshot = useCallback(async () => {
    try {
      const [nextStats, nextScores, nextKeys, nextWords] = await Promise.all([
        getStats(),
        syncGameScoresFromDb(),
        getKeyStats(),
        getMissedWords(50)
      ])
      setStats(nextStats)
      setGameScores(nextScores)
      setKeyStats(nextKeys)
      setMissedWords(nextWords)
      setProfile(loadUserProfile())
      setSelectedAvatar(readSavedAvatar())
    } catch {
      // keep previous snapshot on transient failure
    }
  }, [])

  useEffect(() => {
    void refreshLiveSnapshot()
  }, [refreshLiveSnapshot])

  // Real-time live subscription across tests, games, levels, keys, words, and profile
  useEffect(() => {
    return subscribeDataChange(['all'], () => {
      void refreshLiveSnapshot()
      setLiveTick((tick) => tick + 1)
    })
  }, [refreshLiveSnapshot])

  // Unlocked level avatars (Level 1 starter + all completed non-tampered levels)
  const unlockedLevels = useMemo(() => {
    const set = new Set<number>([1])
    for (const def of LEVELS) {
      const rec = byLevel.get(def.level)
      if (rec?.completed_at && !rec.tampered) set.add(def.level)
    }
    return set
  }, [byLevel])

  const equippedLevel = useMemo(() => {
    if (selectedAvatar && unlockedLevels.has(selectedAvatar)) {
      return getLevel(selectedAvatar)
    }
    return currentLevel
  }, [selectedAvatar, unlockedLevels, currentLevel])

  const equipAvatar = (levelNum: number) => {
    if (!unlockedLevels.has(levelNum)) return
    setSelectedAvatar(levelNum)
    try {
      localStorage.setItem(AVATAR_KEY, String(levelNum))
    } catch {
      // ignore storage errors
    }
    setAvatarPickerOpen(false)
  }

  // Real-time most-played game types / genre breakdown
  const arcadeAnalytics = useMemo(() => {
    let totalRuns = 0
    let totalBestScore = 0
    let topArcadeWpm = 0
    const byCategory = new Map<
      string,
      { category: string; runs: number; bestScore: number; topGame: string; gamesPlayed: number }
    >()

    for (const meta of GAMES) {
      const score = gameScores[meta.id]
      if (!score) continue
      totalRuns += score.plays
      totalBestScore += score.bestScore
      if (score.bestWpm > topArcadeWpm) topArcadeWpm = score.bestWpm

      const prev = byCategory.get(meta.accentBadge) ?? {
        category: meta.accentBadge,
        runs: 0,
        bestScore: 0,
        topGame: meta.title,
        gamesPlayed: 0
      }
      const nextRuns = prev.runs + score.plays
      const nextBest = Math.max(prev.bestScore, score.bestScore)
      const isBetterGame = score.plays > 0 && score.bestScore >= prev.bestScore
      byCategory.set(meta.accentBadge, {
        category: meta.accentBadge,
        runs: nextRuns,
        bestScore: nextBest,
        topGame: isBetterGame ? meta.title : prev.topGame,
        gamesPlayed: prev.gamesPlayed + (score.plays > 0 ? 1 : 0)
      })
    }

    const categories = Array.from(byCategory.values())
      .filter((entry) => entry.runs > 0)
      .sort((a, b) => b.runs - a.runs || b.bestScore - a.bestScore)

    const favoriteGame = GAMES.map((meta) => ({ meta, score: gameScores[meta.id] }))
      .filter((entry) => entry.score && entry.score.plays > 0)
      .sort((a, b) => b.score.plays - a.score.plays || b.score.bestScore - a.score.bestScore)[0]

    return {
      totalRuns,
      totalBestScore,
      topArcadeWpm,
      categories,
      favoriteGame
    }
  }, [gameScores])

  // Infinite scroll table powered by the single shared source of truth
  const fetchTablePage = useCallback(
    async (cursor: number | null, limit: number): Promise<InfiniteScrollPage<ProfileRow, number>> => {
      if (activeTab === 'tests') {
        const page = await getHistoryPage(cursor, limit)
        return {
          items: page.results.map((item) => ({ kind: 'tests', id: item.id, data: item })),
          nextCursor: page.results.at(-1)?.id ?? null,
          hasMore: page.has_more
        }
      }

      if (activeTab === 'games') {
        const scores = loadGameScores()
        const all: GameSummaryRow[] = GAMES.map((meta) => ({
          gameId: meta.id,
          title: meta.title,
          category: meta.accentBadge,
          score: scores[meta.id]
        })).sort(
          (a, b) =>
            b.score.plays - a.score.plays ||
            b.score.bestScore - a.score.bestScore ||
            a.title.localeCompare(b.title)
        )
        const page = paginateArray(all, cursor, limit)
        return {
          ...page,
          items: page.items.map((item) => ({ kind: 'games', id: item.gameId, data: item }))
        }
      }

      const levels = await getLevels()
      const page = paginateArray(levels, cursor, limit)
      return {
        ...page,
        items: page.items.map((item) => ({ kind: 'ranks', id: item.level, data: item }))
      }
    },
    [activeTab]
  )

  const getRowKey = useCallback((row: ProfileRow) => `${row.kind}:${row.id}`, [])

  const {
    items: tableRows,
    total: tableTotal,
    loading: tableLoading,
    loadingMore,
    hasMore,
    loadMoreFailed,
    sentinelRef,
    loadMore
  } = useInfiniteScroll<ProfileRow, number>({
    fetchPage: fetchTablePage,
    getKey: getRowKey,
    pageSize: 15,
    rootMargin: '220px 0px',
    rootRef: tableScrollRef,
    enabled: activeTab !== 'skills',
    resetKey: `${activeTab}:${liveTick}`
  })

  const openProfileEditor = () => {
    setDraftName(profile.displayName)
    setDraftHandle(profile.handle)
    setDraftBio(profile.bio)
    setDraftGoal(String(profile.goalWpm))
    setEditingProfile(true)
  }

  const startQuickRename = () => {
    setQuickNameDraft(profile.displayName)
    setQuickRenaming(true)
  }

  const commitQuickRename = () => {
    const trimmed = quickNameDraft.trim()
    if (trimmed) {
      const saved = saveUserProfile({ displayName: trimmed })
      setProfile(saved)
    }
    setQuickRenaming(false)
  }

  const saveProfileEdits = () => {
    const saved = saveUserProfile({
      displayName: draftName,
      handle: draftHandle,
      bio: draftBio,
      goalWpm: Number(draftGoal) || profile.goalWpm
    })
    setProfile(saved)
    setEditingProfile(false)
  }

  const cycleCoverPreset = () => {
    setCoverFailed(false)
    const order: UserProfile['coverPreset'][] = ['desk', 'slate', 'amber']
    const next = order[(order.indexOf(profile.coverPreset) + 1) % order.length]
    const saved = saveUserProfile({ coverPreset: next, customCoverUrl: null })
    setProfile(saved)
  }

  const handleUploadCover = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || file.size > 3_500_000) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCoverFailed(false)
        const saved = saveUserProfile({ customCoverUrl: reader.result })
        setProfile(saved)
      }
    }
    reader.readAsDataURL(file)
  }

  const bestSpeed = Math.max(Math.round(stats.best_wpm), arcadeAnalytics.topArcadeWpm)
  const goalPct = Math.min(100, Math.round((bestSpeed / Math.max(1, profile.goalWpm)) * 100))
  const joinedLabel = useMemo(() => {
    const date = new Date(profile.joinedAt)
    return Number.isNaN(date.getTime())
      ? 'Member'
      : `Joined ${date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`
  }, [profile.joinedAt])

  const weakKeysList = useMemo(() => keyStats.slice(0, 12), [keyStats])

  return (
    <div className="mx-auto w-full max-w-[920px] pb-10">
      {/* Facebook-Style Profile Header Shell — Cover strictly bounded to ~785px width, rounded, NOT full background */}
      <section className="fade-up mx-auto w-full max-w-[785px]">
        {/* Rounded 785px Cover Photo Banner */}
        <div className="relative h-[200px] w-full overflow-hidden rounded-2xl border border-line/60 bg-surface sm:h-[235px]">
          {profile.customCoverUrl && !coverFailed ? (
            <img
              src={profile.customCoverUrl}
              alt="Profile cover"
              referrerPolicy="no-referrer"
              onError={() => setCoverFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : profile.coverPreset === 'desk' && !coverFailed ? (
            <img
              src={defaultCoverImg}
              alt="Minimalist mechanical keyboard studio desk"
              referrerPolicy="no-referrer"
              onError={() => setCoverFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : profile.coverPreset === 'amber' ? (
            <div className="h-full w-full bg-[radial-gradient(circle_at_22%_30%,rgba(242,193,78,0.28),transparent_55%),radial-gradient(circle_at_82%_75%,rgba(242,193,78,0.14),transparent_50%),linear-gradient(135deg,#181410_0%,#111318_60%,#1c1610_100%)]" />
          ) : (
            <div className="h-full w-full bg-[radial-gradient(circle_at_75%_25%,rgba(148,163,184,0.2),transparent_55%),linear-gradient(135deg,#0f131b_0%,#182030_55%,#0e1118_100%)]" />
          )}

          {/* Measured contrast scrim */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />

          {/* Cover controls (top right) */}
          <div className="absolute right-3 top-3 flex items-center gap-1.5">
            <button
              type="button"
              onClick={cycleCoverPreset}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-black/55 px-2.5 py-1.5 text-[11px] font-medium text-white backdrop-blur-md transition-colors hover:bg-black/75"
            >
              <ImageIcon size={12} /> Style
            </button>
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-black/55 px-2.5 py-1.5 text-[11px] font-medium text-white backdrop-blur-md transition-colors hover:bg-black/75"
            >
              <Camera size={12} /> Upload cover
            </button>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleUploadCover}
            />
          </div>

          {/* Subtle bottom-right rank crest label on cover */}
          <div className="pointer-events-none absolute bottom-3 right-4 hidden text-right sm:block">
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-300/90">
              {levelTier(currentLevel.level)} Rank
            </div>
            <div className="text-sm font-semibold text-white">
              Level {currentLevel.level} · {currentLevel.name}
            </div>
          </div>
        </div>

        {/* Facebook-Style Overlapping Avatar + Name + Rank Identity Strip */}
        <div className="relative px-3 sm:px-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-4">
              {/* Circular overlapping avatar */}
              <div className="relative -mt-14 h-28 w-28 shrink-0 sm:-mt-16 sm:h-32 sm:w-32">
                <div className="h-full w-full overflow-hidden rounded-full border-4 border-bg bg-surface shadow-[0_12px_32px_-12px_var(--c-shadow)] ring-1 ring-line/70">
                  <LevelArt level={equippedLevel} eager />
                </div>
                <button
                  type="button"
                  onClick={() => setAvatarPickerOpen((open) => !open)}
                  title="Switch unlocked avatar"
                  aria-label="Switch unlocked avatar"
                  className="absolute bottom-1 right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-bg bg-surface text-text shadow-md transition-colors hover:bg-accent hover:text-bg"
                >
                  <Camera size={14} />
                </button>
              </div>

              {/* Name (click to rename inline), Current Rank, Handle */}
              <div className="pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  {quickRenaming ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        commitQuickRename()
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        ref={quickNameInputRef}
                        type="text"
                        value={quickNameDraft}
                        onChange={(e) => setQuickNameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') setQuickRenaming(false)
                        }}
                        maxLength={48}
                        aria-label="Rename display name"
                        className="w-48 rounded-lg border border-accent bg-surface px-2.5 py-1 text-lg font-semibold text-text outline-none sm:w-56 sm:text-xl"
                      />
                      <button
                        type="submit"
                        aria-label="Save name"
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-bg hover:opacity-90"
                      >
                        <Check size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label="Cancel rename"
                        onClick={() => setQuickRenaming(false)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-line/70 text-sub hover:text-text"
                      >
                        <X size={14} />
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={startQuickRename}
                      title="Click to rename"
                      className="group/title inline-flex items-center gap-2 text-left"
                    >
                      <h1 className="text-xl font-semibold tracking-tight text-text transition-colors group-hover/title:text-accent sm:text-2xl">
                        {profile.displayName}
                      </h1>
                      <span className="flex h-6 w-6 items-center justify-center rounded-md text-faint transition-colors group-hover/title:bg-elevated group-hover/title:text-accent">
                        <Pencil size={13} />
                      </span>
                    </button>
                  )}
                  <span className="text-xs text-faint">@{profile.handle}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-sub">
                  <span className="font-semibold text-accent">
                    {currentLevel.name} (Lv.{currentLevel.level})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{levelTier(currentLevel.level)} Tier</span>
                  <span aria-hidden="true">·</span>
                  <span>{joinedLabel}</span>
                </div>
              </div>
            </div>

            {/* Profile primary actions */}
            <div className="flex items-center gap-2 pb-1">
              <button
                type="button"
                onClick={openProfileEditor}
                className="btn btn-ghost !py-1.5 whitespace-nowrap text-xs"
              >
                <Pencil size={13} /> Edit profile
              </button>
              <button
                type="button"
                onClick={onOpenLevels}
                className="btn btn-accent !py-1.5 whitespace-nowrap text-xs"
              >
                <Trophy size={13} /> Ranks
              </button>
            </div>
          </div>

          {/* Bio line */}
          {profile.bio && <p className="mt-3 max-w-2xl text-xs leading-relaxed text-sub">{profile.bio}</p>}

          {/* Inline Profile Editor */}
          {editingProfile && (
            <div className="mt-4 rounded-xl border border-line/70 bg-surface p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-text">Edit profile details</h2>
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  className="rounded p-1 text-faint hover:text-text"
                  aria-label="Close editor"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-sub">
                    Display name
                  </span>
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    maxLength={48}
                    className="mt-1 w-full rounded-lg border border-line/70 bg-bg/70 px-3 py-1.5 text-xs text-text outline-none focus:border-accent"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-sub">
                    Handle
                  </span>
                  <input
                    type="text"
                    value={draftHandle}
                    onChange={(e) => setDraftHandle(e.target.value)}
                    maxLength={24}
                    className="mt-1 w-full rounded-lg border border-line/70 bg-bg/70 px-3 py-1.5 text-xs text-text outline-none focus:border-accent"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-sub">
                    Speed goal (WPM)
                  </span>
                  <input
                    type="number"
                    min={20}
                    max={250}
                    value={draftGoal}
                    onChange={(e) => setDraftGoal(e.target.value)}
                    className="tnum mt-1 w-full rounded-lg border border-line/70 bg-bg/70 px-3 py-1.5 text-xs text-text outline-none focus:border-accent"
                  />
                </label>
              </div>
              <label className="mt-3 block">
                <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-sub">
                  Bio
                </span>
                <input
                  type="text"
                  value={draftBio}
                  onChange={(e) => setDraftBio(e.target.value)}
                  maxLength={180}
                  className="mt-1 w-full rounded-lg border border-line/70 bg-bg/70 px-3 py-1.5 text-xs text-text outline-none focus:border-accent"
                />
              </label>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  className="btn btn-ghost !py-1.5 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveProfileEdits}
                  className="btn btn-accent !py-1.5 text-xs"
                >
                  <Check size={13} /> Save profile
                </button>
              </div>
            </div>
          )}

          {/* Inline Unlocked Avatar Picker */}
          {avatarPickerOpen && (
            <div className="mt-4 rounded-xl border border-line/70 bg-surface p-4">
              <div className="mb-2.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-text">
                  Unlocked Rank Avatars ({unlockedLevels.size}/{LEVEL_COUNT})
                </span>
                <button
                  type="button"
                  onClick={() => setAvatarPickerOpen(false)}
                  className="rounded p-1 text-faint hover:text-text"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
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
                          ? `Lv.${def.level} ${def.name} (Equip)`
                          : `Lv.${def.level} ${def.name} (Locked)`
                      }
                      className={cn(
                        'relative aspect-square overflow-hidden rounded-full border transition-transform',
                        active
                          ? 'border-accent ring-2 ring-accent/60'
                          : owned
                            ? 'border-line/70 hover:scale-105 hover:border-accent/60'
                            : 'cursor-not-allowed border-line/40 opacity-45'
                      )}
                    >
                      <LevelArt level={def} locked={!owned} />
                      {!owned && (
                        <span className="absolute inset-0 flex items-center justify-center bg-bg/55">
                          <Lock size={11} className="text-sub" />
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Live Rank Progression & WPM Goal Strip */}
          <div className="mt-5 grid gap-3 border-t border-line/50 pt-5 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-text">
                  Rank progression · {completedCount}/{LEVEL_COUNT} cleared
                </span>
                <span className="tnum font-semibold text-accent">{progress}%</span>
              </div>
              <ProgressBar value={progress} className="mt-2" />
              <div className="tnum mt-1.5 flex items-center justify-between text-[11px] text-sub">
                {remainingCount > 0 ? (
                  <>
                    <span className="inline-flex items-center gap-1">
                      <Target size={11} className="text-accent" /> Next: Lv.{currentLevel.level}{' '}
                      {currentLevel.name}
                    </span>
                    <span>
                      {currentLevel.targetWpm} wpm · {currentLevel.targetAccuracy}%
                      {currentRecord?.best_wpm ? ` (best ${Math.round(currentRecord.best_wpm)})` : ''}
                    </span>
                  </>
                ) : (
                  <span className="text-accent">All 30 ranks mastered</span>
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-text">Speed goal · {profile.goalWpm} WPM</span>
                <span className="tnum font-semibold text-text">
                  {bestSpeed} / {profile.goalWpm} wpm
                </span>
              </div>
              <ProgressBar value={goalPct} className="mt-2" />
              <div className="tnum mt-1.5 flex items-center justify-between text-[11px] text-sub">
                <span>{stats.total_words.toLocaleString()} words typed</span>
                <span>{formatDuration(stats.total_seconds)} active time</span>
              </div>
            </div>
          </div>

          {/* Live Career Stats Row */}
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line/50 pt-5 sm:grid-cols-5">
            {[
              { label: 'Best WPM', value: String(bestSpeed), accent: true },
              { label: 'Avg WPM', value: String(Math.round(stats.avg_wpm)) },
              { label: 'Accuracy', value: `${stats.avg_accuracy.toFixed(1)}%` },
              { label: 'Daily Streak', value: `${stats.current_streak}d` },
              { label: 'Arcade Runs', value: arcadeAnalytics.totalRuns.toLocaleString() }
            ].map((item) => (
              <div key={item.label} className="py-1">
                <div
                  className={cn(
                    'tnum text-xl font-semibold',
                    item.accent ? 'text-accent' : 'text-text'
                  )}
                >
                  {item.value}
                </div>
                <div className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-sub">
                  {item.label}
                </div>
              </div>
            ))}
          </div>

          {/* Most-Played Game Types & Genre DNA (Updates Live) */}
          <div className="mt-5 border-t border-line/50 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-text">Most-played game styles</h2>
                <p className="mt-0.5 text-xs text-sub">
                  {arcadeAnalytics.favoriteGame
                    ? `Top game: ${arcadeAnalytics.favoriteGame.meta.title} (${arcadeAnalytics.favoriteGame.score.plays} runs · best ${arcadeAnalytics.favoriteGame.score.bestScore.toLocaleString()})`
                    : 'Play any arcade game to build your live genre profile.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenGames}
                className="btn btn-ghost !py-1.5 whitespace-nowrap text-xs"
              >
                <Gamepad2 size={13} /> Open Arcade
              </button>
            </div>

            {arcadeAnalytics.categories.length > 0 ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {arcadeAnalytics.categories.slice(0, 6).map((cat) => {
                  const share = Math.round(
                    (cat.runs / Math.max(1, arcadeAnalytics.totalRuns)) * 100
                  )
                  return (
                    <div
                      key={cat.category}
                      className="rounded-xl border border-line/50 bg-surface/70 px-3.5 py-3"
                    >
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-text">{cat.category}</span>
                        <span className="tnum text-[11px] text-sub">
                          {cat.runs} run{cat.runs === 1 ? '' : 's'} · {share}%
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                        <div
                          className="h-full rounded-full bg-accent transition-all duration-300"
                          style={{ width: `${Math.max(6, share)}%` }}
                        />
                      </div>
                      <div className="tnum mt-1.5 flex items-center justify-between text-[11px] text-faint">
                        <span>Top: {cat.topGame}</span>
                        <span>Best {cat.bestScore.toLocaleString()}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line/50 bg-surface/60 px-4 py-3 text-xs text-sub">
                <span>No arcade runs recorded yet — your favorite genres appear here live as you play.</span>
                <button
                  type="button"
                  onClick={onOpenGames}
                  className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                >
                  <Play size={12} /> Play a game
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Live Real-Time Profile Data Tables (aligned to the clean editorial width) */}
      <section className="fade-up mx-auto mt-7 w-full max-w-[785px] overflow-hidden rounded-2xl border border-line/60 bg-surface/75">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/60 px-4 py-3">
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Profile tables">
            {(
              [
                { id: 'tests', label: 'Recent Tests', icon: History },
                { id: 'games', label: 'Arcade Table', icon: Gamepad2 },
                { id: 'ranks', label: 'Rank Milestones', icon: Layers },
                { id: 'skills', label: 'Weak Keys & Words', icon: KeyRound }
              ] as const
            ).map((tab) => {
              const Icon = tab.icon
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveTab(tab.id)
                    if (tableScrollRef.current) tableScrollRef.current.scrollTop = 0
                  }}
                  className={cn(
                    'flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                    active
                      ? 'bg-accent-soft text-accent'
                      : 'text-sub hover:bg-elevated/50 hover:text-text'
                  )}
                >
                  <Icon size={13} />
                  {tab.label}
                </button>
              )
            })}
          </div>

          <span className="inline-flex items-center gap-1.5 text-[11px] text-faint">
            <Flame size={12} className="text-accent" /> Live sync enabled
          </span>
        </div>

        {activeTab === 'skills' ? (
          <div className="grid gap-5 p-4 sm:grid-cols-2">
            {/* Weak Keys Table */}
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-text">Keys to sharpen</h3>
                {weakKeysList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onPracticeWeakKeys(weakKeysList.slice(0, 6).map((k) => k.key))}
                    className="text-[11px] font-medium text-accent hover:underline"
                  >
                    Drill weak keys
                  </button>
                )}
              </div>
              {weakKeysList.length > 0 ? (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line/60 text-[10px] uppercase tracking-[0.14em] text-sub">
                      <th className="py-2 font-medium">Key</th>
                      <th className="py-2 text-right font-medium">Hits</th>
                      <th className="py-2 text-right font-medium">Misses</th>
                      <th className="py-2 text-right font-medium">Acc</th>
                    </tr>
                  </thead>
                  <tbody>
                    {weakKeysList.map((k) => (
                      <tr key={k.key} className="border-b border-line/30 last:border-0">
                        <td className="py-2 font-mono font-semibold uppercase text-text">
                          {k.key === ' ' ? 'SPACE' : k.key}
                        </td>
                        <td className="tnum py-2 text-right text-sub">{k.hits}</td>
                        <td className="tnum py-2 text-right text-error">{k.misses}</td>
                        <td className="tnum py-2 text-right font-semibold text-accent">
                          {k.accuracy.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="py-8 text-center text-xs text-sub">
                  Complete a few tests to uncover your slowest or most-missed keys.
                </p>
              )}
            </div>

            {/* Missed Words Table */}
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-text">Frequent missed words</h3>
                {missedWords.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onPracticeMissedWords(missedWords.slice(0, 15).map((w) => w.word))
                    }
                    className="text-[11px] font-medium text-accent hover:underline"
                  >
                    Drill words
                  </button>
                )}
              </div>
              {missedWords.length > 0 ? (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line/60 text-[10px] uppercase tracking-[0.14em] text-sub">
                      <th className="py-2 font-medium">Word</th>
                      <th className="py-2 text-right font-medium">Misses</th>
                      <th className="py-2 text-right font-medium">Seen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {missedWords.slice(0, 12).map((w) => (
                      <tr key={w.word} className="border-b border-line/30 last:border-0">
                        <td className="py-2 font-mono font-medium text-text">{w.word}</td>
                        <td className="tnum py-2 text-right font-semibold text-error">
                          {w.misses}
                        </td>
                        <td className="py-2 text-right text-sub">{timeAgo(w.last_missed_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="py-8 text-center text-xs text-sub">
                  No missed words tracked yet — clean accuracy!
                </p>
              )}
            </div>
          </div>
        ) : (
          <div ref={tableScrollRef} className="max-h-[420px] overflow-y-auto overflow-x-auto">
            {tableRows.length > 0 ? (
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 z-10 bg-surface/95 backdrop-blur-sm">
                  <tr className="border-b border-line/70 text-[10px] uppercase tracking-[0.14em] text-sub">
                    {activeTab === 'tests' && (
                      <>
                        <th className="px-4 py-2.5 font-medium">When</th>
                        <th className="px-4 py-2.5 font-medium">Mode</th>
                        <th className="px-4 py-2.5 text-right font-medium">WPM</th>
                        <th className="px-4 py-2.5 text-right font-medium">Raw</th>
                        <th className="px-4 py-2.5 text-right font-medium">Accuracy</th>
                        <th className="px-4 py-2.5 text-right font-medium">Time</th>
                        <th className="px-4 py-2.5 text-right font-medium">Errors</th>
                      </>
                    )}
                    {activeTab === 'games' && (
                      <>
                        <th className="px-4 py-2.5 font-medium">Game</th>
                        <th className="px-4 py-2.5 font-medium">Style</th>
                        <th className="px-4 py-2.5 text-right font-medium">Runs</th>
                        <th className="px-4 py-2.5 text-right font-medium">Best Score</th>
                        <th className="px-4 py-2.5 text-right font-medium">Best WPM</th>
                        <th className="px-4 py-2.5 text-right font-medium">Combo</th>
                      </>
                    )}
                    {activeTab === 'ranks' && (
                      <>
                        <th className="px-4 py-2.5 font-medium">Rank</th>
                        <th className="px-4 py-2.5 font-medium">Tier</th>
                        <th className="px-4 py-2.5 text-right font-medium">Target</th>
                        <th className="px-4 py-2.5 text-right font-medium">Your Best</th>
                        <th className="px-4 py-2.5 text-right font-medium">Status</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((row) => {
                    if (row.kind === 'tests') {
                      const r = row.data
                      return (
                        <tr
                          key={getRowKey(row)}
                          className="border-b border-line/30 last:border-0 hover:bg-elevated/35"
                        >
                          <td className="whitespace-nowrap px-4 py-2.5 text-sub">
                            {timeAgo(r.created_at)}
                          </td>
                          <td className="px-4 py-2.5 text-sub">
                            {r.mode}
                            {r.mode_limit ? ` ${r.mode_limit}` : ''}
                          </td>
                          <td className="tnum px-4 py-2.5 text-right font-semibold text-accent">
                            {r.wpm}
                          </td>
                          <td className="tnum px-4 py-2.5 text-right text-sub">{r.raw_wpm}</td>
                          <td className="tnum px-4 py-2.5 text-right text-sub">
                            {r.accuracy.toFixed(1)}%
                          </td>
                          <td className="tnum px-4 py-2.5 text-right text-sub">
                            {formatDuration(r.duration)}
                          </td>
                          <td className="tnum px-4 py-2.5 text-right text-sub">{r.errors}</td>
                        </tr>
                      )
                    }

                    if (row.kind === 'games') {
                      const g = row.data
                      return (
                        <tr
                          key={getRowKey(row)}
                          className="border-b border-line/30 last:border-0 hover:bg-elevated/35"
                        >
                          <td className="px-4 py-2.5 font-medium text-text">
                            <span className="inline-flex items-center gap-1.5">
                              {g.score.isFavorite && (
                                <Star size={11} className="fill-accent text-accent" />
                              )}
                              {g.title}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-sub">{g.category}</td>
                          <td className="tnum px-4 py-2.5 text-right text-sub">{g.score.plays}</td>
                          <td className="tnum px-4 py-2.5 text-right font-semibold text-accent">
                            {g.score.bestScore.toLocaleString()}
                          </td>
                          <td className="tnum px-4 py-2.5 text-right text-sub">{g.score.bestWpm}</td>
                          <td className="tnum px-4 py-2.5 text-right text-sub">
                            {g.score.bestCombo}×
                          </td>
                        </tr>
                      )
                    }

                    const lv = row.data
                    const def = getLevel(lv.level)
                    const cleared = Boolean(lv.completed_at)
                    return (
                      <tr
                        key={getRowKey(row)}
                        className="border-b border-line/30 last:border-0 hover:bg-elevated/35"
                      >
                        <td className="px-4 py-2.5">
                          <span className="tnum font-semibold text-text">Lv.{lv.level}</span>{' '}
                          <span className="text-sub">{def.name}</span>
                        </td>
                        <td className="px-4 py-2.5 text-sub">{levelTier(lv.level)}</td>
                        <td className="tnum px-4 py-2.5 text-right text-sub">
                          {def.targetWpm} wpm · {def.targetAccuracy}%
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-text">
                          {lv.best_wpm > 0
                            ? `${Math.round(lv.best_wpm)} wpm · ${lv.best_accuracy.toFixed(0)}%`
                            : '—'}
                        </td>
                        <td
                          className={cn(
                            'px-4 py-2.5 text-right font-medium',
                            cleared ? 'text-accent' : 'text-faint'
                          )}
                        >
                          {cleared ? 'Cleared' : lv.level === currentLevel.level ? 'Current' : 'Locked'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            ) : (
              <div className="px-6 py-14 text-center text-xs text-sub">
                {tableLoading
                  ? 'Loading live records…'
                  : 'No tests recorded yet. Finish a typing test or game and your profile updates live.'}
              </div>
            )}

            <InfiniteScrollFooter
              sentinelRef={sentinelRef}
              loadingMore={loadingMore}
              loadMoreFailed={loadMoreFailed}
              hasMore={hasMore}
              itemCount={tableRows.length}
              totalCount={tableTotal}
              endLabel="All records loaded"
              onLoadMore={loadMore}
            />
          </div>
        )}
      </section>
    </div>
  )
}
