import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  Camera,
  Check,
  Crosshair,
  Gamepad2,
  History,
  Image as ImageIcon,
  Keyboard,
  LayoutGrid,
  Lock,
  Pencil,
  Play,
  RotateCcw,
  Star,
  Target,
  Trophy,
  X
} from 'lucide-react'
import defaultCoverImg from '../../assets/images/profile_cover_desk_1797180390228.jpg'
import { useLevelProgress } from '../../context/LevelProgressContext'
import {
  loadDailyChallenges,
  loadGameScores,
  setActiveTrainingPack,
  syncGameScoresFromDb,
  syncWeakKeysCache,
  type GameHighScore,
  type GameId
} from '../../engine'
import {
  paginateArray,
  useInfiniteScroll,
  type InfiniteScrollPage
} from '../../hooks/useInfiniteScroll'
import {
  clearKeyStats,
  getHistoryPage,
  getKeyStats,
  getLevels,
  getMissedWords,
  getStats
} from '../../lib/api'
import {
  loadUserProfile,
  saveUserProfile,
  subscribeDataChange,
  type UserProfile
} from '../../lib/dataBus'
import { LEVELS, LEVEL_COUNT, getLevel, levelTier } from '../../lib/levels'
import { cn, formatDuration, timeAgo } from '../../lib/utils'
import type {
  HistoryStats,
  KeyStatRecord,
  LevelRecord,
  MissedWordRecord,
  TestResult
} from '../../types'
import { GAMES } from '../games/registry'
import LevelArt from '../levels/LevelArt'
import ProgressBar from '../levels/ProgressBar'
import VirtualKeyboard from '../typing/VirtualKeyboard'
import InfiniteScrollFooter from '../ui/InfiniteScrollFooter'

const AVATAR_KEY = 'tz.selectedAvatarLevel'

interface ProfileViewProps {
  onOpenLevels: () => void
  onOpenGames: () => void
  onPracticeWeakKeys: (keys: string[]) => void
  onPracticeMissedWords: (words: string[]) => void
}

type ProfileTab = 'overview' | 'keyboard' | 'activity'
type ActivityView = 'tests' | 'ranks'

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

/** Map a tracked character to its KeyboardEvent.code for the VirtualKeyboard heatmap. */
function charToCode(ch: string): string | null {
  if (/^[a-z]$/.test(ch)) return `Key${ch.toUpperCase()}`
  if (/^[0-9]$/.test(ch)) return `Digit${ch}`
  const map: Record<string, string> = {
    ' ': 'Space',
    '-': 'Minus',
    '=': 'Equal',
    '[': 'BracketLeft',
    ']': 'BracketRight',
    '\\': 'Backslash',
    ';': 'Semicolon',
    "'": 'Quote',
    ',': 'Comma',
    '.': 'Period',
    '/': 'Slash',
    '`': 'Backquote'
  }
  return map[ch] ?? null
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
  const [dailyChallenges, setDailyChallenges] = useState(() => loadDailyChallenges())
  const [keyStats, setKeyStats] = useState<KeyStatRecord[]>([])
  const [missedWords, setMissedWords] = useState<MissedWordRecord[]>([])

  // 3 focused tabs: Overview | Keyboard | Activity
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview')
  const [activityView, setActivityView] = useState<ActivityView>('tests')
  const [liveTick, setLiveTick] = useState(0)

  // Subtle inline editing states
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
      setDailyChallenges(loadDailyChallenges())
      setKeyStats(nextKeys)
      setMissedWords(nextWords)
      syncWeakKeysCache(nextKeys, nextWords)
      setProfile(loadUserProfile())
      setSelectedAvatar(readSavedAvatar())
    } catch {
      // keep previous snapshot on transient failure
    }
  }, [])

  useEffect(() => {
    void refreshLiveSnapshot()
  }, [refreshLiveSnapshot])

  useEffect(() => {
    return subscribeDataChange(['all'], () => {
      void refreshLiveSnapshot()
      setLiveTick((tick) => tick + 1)
    })
  }, [refreshLiveSnapshot])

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

  // Real-time game styles breakdown
  const arcadeAnalytics = useMemo(() => {
    let totalRuns = 0
    let topArcadeWpm = 0
    const byCategory = new Map<
      string,
      { category: string; runs: number; bestScore: number; topGame: string }
    >()

    for (const meta of GAMES) {
      const score = gameScores[meta.id]
      if (!score) continue
      totalRuns += score.plays
      if (score.bestWpm > topArcadeWpm) topArcadeWpm = score.bestWpm

      const prev = byCategory.get(meta.accentBadge) ?? {
        category: meta.accentBadge,
        runs: 0,
        bestScore: 0,
        topGame: meta.title
      }
      const nextRuns = prev.runs + score.plays
      const nextBest = Math.max(prev.bestScore, score.bestScore)
      const isBetterGame = score.plays > 0 && score.bestScore >= prev.bestScore
      byCategory.set(meta.accentBadge, {
        category: meta.accentBadge,
        runs: nextRuns,
        bestScore: nextBest,
        topGame: isBetterGame ? meta.title : prev.topGame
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
      topArcadeWpm,
      categories,
      favoriteGame
    }
  }, [gameScores])

  // Keyboard heatmap & issue keys diagnostics
  const keyboardHeat = useMemo(() => {
    const map = new Map<string, number>()
    for (const stat of keyStats) {
      const code = charToCode(stat.key.toLowerCase())
      if (!code) continue
      if (stat.hits + stat.misses < 2) continue
      map.set(code, stat.accuracy)
    }
    return map
  }, [keyStats])

  const issueKeys = useMemo(
    () =>
      keyStats
        .filter((s) => s.misses > 0)
        .sort((a, b) => a.accuracy - b.accuracy || b.misses - a.misses)
        .slice(0, 12),
    [keyStats]
  )

  const drillableWeakKeys = useMemo(
    () =>
      keyStats
        .filter((s) => /^[a-z]$/.test(s.key) && s.misses > 0)
        .sort((a, b) => a.accuracy - b.accuracy || b.misses - a.misses)
        .slice(0, 6)
        .map((s) => s.key),
    [keyStats]
  )

  const handleResetKeyStats = async () => {
    await clearKeyStats()
    setKeyStats([])
  }

  // Active table mode: Overview -> Arcade table | Activity -> Tests or Ranks
  const activeTableKind =
    activeTab === 'overview' ? 'games' : activeTab === 'activity' ? activityView : null

  const fetchTablePage = useCallback(
    async (
      cursor: number | null,
      limit: number
    ): Promise<InfiniteScrollPage<ProfileRow, number>> => {
      if (activeTableKind === 'tests') {
        const page = await getHistoryPage(cursor, limit)
        return {
          items: page.results.map((item) => ({ kind: 'tests', id: item.id, data: item })),
          nextCursor: page.results.at(-1)?.id ?? null,
          hasMore: page.has_more
        }
      }

      if (activeTableKind === 'games') {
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
    [activeTableKind]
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
    enabled: activeTableKind !== null,
    resetKey: `${activeTableKind ?? 'none'}:${liveTick}`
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

  return (
    <div className="mx-auto w-full max-w-[785px] pb-12">
      {/* Subtle Bounded Cover Banner (~785px, rounded, calm editorial aesthetic) */}
      <section className="fade-up">
        <div className="group/cover relative h-[175px] w-full overflow-hidden rounded-2xl border border-line/45 bg-surface sm:h-[205px]">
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
            <div className="h-full w-full bg-[radial-gradient(circle_at_22%_30%,rgba(242,193,78,0.22),transparent_55%),linear-gradient(135deg,#181410_0%,#111318_60%,#1a1611_100%)]" />
          ) : (
            <div className="h-full w-full bg-[radial-gradient(circle_at_75%_25%,rgba(148,163,184,0.16),transparent_55%),linear-gradient(135deg,#0f131b_0%,#161d2b_55%,#0e1118_100%)]" />
          )}

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />

          {/* Quiet cover actions — unobtrusive until hovered/focused */}
          <div className="absolute right-3 top-3 flex items-center gap-1.5 opacity-75 transition-opacity group-hover/cover:opacity-100 focus-within:opacity-100">
            <button
              type="button"
              onClick={cycleCoverPreset}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-black/45 px-2.5 py-1 text-[11px] font-medium text-white/90 backdrop-blur-md transition-colors hover:bg-black/70"
            >
              <ImageIcon size={11} /> Style
            </button>
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-black/45 px-2.5 py-1 text-[11px] font-medium text-white/90 backdrop-blur-md transition-colors hover:bg-black/70"
            >
              <Camera size={11} /> Cover
            </button>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleUploadCover}
            />
          </div>

          {/* Quiet bottom-right rank caption */}
          <div className="pointer-events-none absolute bottom-3 right-4 hidden text-right sm:block">
            <div className="text-[10px] font-medium tracking-[0.14em] text-white/70">
              {levelTier(currentLevel.level)} · Level {currentLevel.level}
            </div>
            <div className="text-xs font-medium text-white/95">{currentLevel.name}</div>
          </div>
        </div>

        {/* Overlapping Circular Avatar + Calm Identity Bar */}
        <div className="relative px-2 sm:px-4">
          <div className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-4">
              <div className="relative -mt-12 h-24 w-24 shrink-0 sm:-mt-14 sm:h-28 sm:w-28">
                <div className="h-full w-full overflow-hidden rounded-full border-[3px] border-bg bg-surface ring-1 ring-line/55">
                  <LevelArt level={equippedLevel} eager />
                </div>
                <button
                  type="button"
                  onClick={() => setAvatarPickerOpen((open) => !open)}
                  title="Switch unlocked avatar"
                  aria-label="Switch unlocked avatar"
                  className="absolute bottom-0.5 right-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-bg bg-surface text-sub transition-colors hover:bg-accent hover:text-bg"
                >
                  <Camera size={12} />
                </button>
              </div>

              <div className="pb-0.5">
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
                        className="w-44 rounded-lg border border-accent bg-surface px-2.5 py-1 text-base font-semibold text-text outline-none sm:w-52 sm:text-lg"
                      />
                      <button
                        type="submit"
                        aria-label="Save name"
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-bg hover:opacity-90"
                      >
                        <Check size={13} />
                      </button>
                      <button
                        type="button"
                        aria-label="Cancel rename"
                        onClick={() => setQuickRenaming(false)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-line/60 text-sub hover:text-text"
                      >
                        <X size={13} />
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={startQuickRename}
                      title="Click to rename"
                      className="group/title inline-flex items-center gap-1.5 text-left"
                    >
                      <h1 className="text-lg font-semibold tracking-tight text-text transition-colors group-hover/title:text-accent sm:text-xl">
                        {profile.displayName}
                      </h1>
                      <Pencil
                        size={12}
                        className="text-faint opacity-0 transition-opacity group-hover/title:opacity-100"
                      />
                    </button>
                  )}
                  <span className="text-xs text-faint">@{profile.handle}</span>
                </div>

                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-sub">
                  <span className="text-text/90">
                    {currentLevel.name} · Lv.{currentLevel.level}
                  </span>
                  <span aria-hidden="true" className="text-faint">
                    ·
                  </span>
                  <span>{joinedLabel}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 pb-0.5">
              <button
                type="button"
                onClick={openProfileEditor}
                className="btn btn-ghost !px-2.5 !py-1.5 whitespace-nowrap text-xs"
              >
                <Pencil size={12} /> Edit
              </button>
              <button
                type="button"
                onClick={onOpenLevels}
                className="btn btn-ghost !px-2.5 !py-1.5 whitespace-nowrap text-xs text-accent"
              >
                <Trophy size={12} /> Ranks
              </button>
            </div>
          </div>

          {profile.bio && (
            <p className="mt-3 max-w-2xl text-xs leading-relaxed text-sub">{profile.bio}</p>
          )}

          {/* Inline Profile Editor */}
          {editingProfile && (
            <div className="mt-4 border-y border-line/45 py-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-medium text-text">Edit profile</h2>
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
                  <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-faint">
                    Display name
                  </span>
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    maxLength={48}
                    className="mt-1 w-full rounded-lg border border-line/60 bg-surface/60 px-2.5 py-1.5 text-xs text-text outline-none focus:border-accent"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-faint">
                    Handle
                  </span>
                  <input
                    type="text"
                    value={draftHandle}
                    onChange={(e) => setDraftHandle(e.target.value)}
                    maxLength={24}
                    className="mt-1 w-full rounded-lg border border-line/60 bg-surface/60 px-2.5 py-1.5 text-xs text-text outline-none focus:border-accent"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-faint">
                    Speed goal (WPM)
                  </span>
                  <input
                    type="number"
                    min={20}
                    max={250}
                    value={draftGoal}
                    onChange={(e) => setDraftGoal(e.target.value)}
                    className="tnum mt-1 w-full rounded-lg border border-line/60 bg-surface/60 px-2.5 py-1.5 text-xs text-text outline-none focus:border-accent"
                  />
                </label>
              </div>
              <label className="mt-3 block">
                <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-faint">
                  Bio
                </span>
                <input
                  type="text"
                  value={draftBio}
                  onChange={(e) => setDraftBio(e.target.value)}
                  maxLength={180}
                  className="mt-1 w-full rounded-lg border border-line/60 bg-surface/60 px-2.5 py-1.5 text-xs text-text outline-none focus:border-accent"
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
                  <Check size={12} /> Save
                </button>
              </div>
            </div>
          )}

          {/* Inline Unlocked Avatar Picker */}
          {avatarPickerOpen && (
            <div className="mt-4 border-y border-line/45 py-4">
              <div className="mb-2.5 flex items-center justify-between text-xs">
                <span className="font-medium text-text">
                  Unlocked avatars ({unlockedLevels.size}/{LEVEL_COUNT})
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
                          ? 'border-accent ring-2 ring-accent/50'
                          : owned
                            ? 'border-line/60 hover:scale-105 hover:border-accent/60'
                            : 'cursor-not-allowed border-line/35 opacity-40'
                      )}
                    >
                      <LevelArt level={def} locked={!owned} />
                      {!owned && (
                        <span className="absolute inset-0 flex items-center justify-center bg-bg/55">
                          <Lock size={10} className="text-sub" />
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Quiet Career Metrics Strip */}
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-line/40 pt-4 sm:grid-cols-5">
            {[
              { label: 'Best WPM', value: String(bestSpeed), accent: true },
              { label: 'Avg WPM', value: String(Math.round(stats.avg_wpm)) },
              { label: 'Accuracy', value: `${stats.avg_accuracy.toFixed(1)}%` },
              { label: 'Streak', value: `${stats.current_streak}d` },
              { label: 'Arcade Runs', value: arcadeAnalytics.totalRuns.toLocaleString() }
            ].map((item) => (
              <div key={item.label}>
                <div
                  className={cn(
                    'tnum text-lg font-semibold',
                    item.accent ? 'text-accent' : 'text-text'
                  )}
                >
                  {item.value}
                </div>
                <div className="mt-0.5 text-[10px] tracking-[0.08em] text-faint">{item.label}</div>
              </div>
            ))}
          </div>

          {/* Subtle 3-Tab Underline Navigation */}
          <nav
            role="tablist"
            aria-label="Profile sections"
            className="mt-6 flex items-center gap-6 border-b border-line/45"
          >
            {(
              [
                { id: 'overview', label: 'Overview', icon: LayoutGrid },
                {
                  id: 'keyboard',
                  label: issueKeys.length > 0 ? `Keyboard (${issueKeys.length})` : 'Keyboard',
                  icon: Keyboard
                },
                { id: 'activity', label: 'Activity', icon: History }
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
                    'relative -mb-px inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 pb-2.5 text-xs font-medium transition-colors',
                    active
                      ? 'border-accent text-text'
                      : 'border-transparent text-sub hover:text-text'
                  )}
                >
                  <Icon size={13} className={active ? 'text-accent' : 'text-faint'} />
                  {tab.label}
                </button>
              )
            })}
          </nav>

          {/* TAB 1: OVERVIEW — Progress, Game Styles & Read-Only Arcade Scores */}
          {activeTab === 'overview' && (
            <div className="fade-up mt-6 space-y-7">
              {/* Quiet Rank & Speed Goal Bars */}
              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-medium text-text">
                      Rank progression · {completedCount}/{LEVEL_COUNT}
                    </span>
                    <span className="tnum text-[11px] text-accent">{progress}%</span>
                  </div>
                  <ProgressBar value={progress} className="mt-2" />
                  <div className="tnum mt-1.5 flex items-center justify-between text-[11px] text-sub">
                    {remainingCount > 0 ? (
                      <>
                        <span className="inline-flex items-center gap-1">
                          <Target size={11} className="text-faint" /> Lv.{currentLevel.level}{' '}
                          {currentLevel.name}
                        </span>
                        <span>
                          {currentLevel.targetWpm} wpm · {currentLevel.targetAccuracy}%
                          {currentRecord?.best_wpm
                            ? ` (${Math.round(currentRecord.best_wpm)})`
                            : ''}
                        </span>
                      </>
                    ) : (
                      <span className="text-accent">All 30 ranks mastered</span>
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-medium text-text">Speed goal</span>
                    <span className="tnum text-[11px] text-sub">
                      {bestSpeed} / {profile.goalWpm} wpm
                    </span>
                  </div>
                  <ProgressBar value={goalPct} className="mt-2" />
                  <div className="tnum mt-1.5 flex items-center justify-between text-[11px] text-sub">
                    <span>{stats.total_words.toLocaleString()} words typed</span>
                    <span>{formatDuration(stats.total_seconds)} active</span>
                  </div>
                </div>
              </div>

              {/* Quiet Daily Bounties Section */}
              <div className="border-t border-line/40 pt-5">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-xs font-medium text-text">Daily bounties</h2>
                    <p className="mt-0.5 text-[11px] text-sub">
                      {dailyChallenges.allCompleted
                        ? 'All 3 bounties cleared today.'
                        : `${dailyChallenges.completedCount} of ${dailyChallenges.totalCount} completed · ${dailyChallenges.dateKey}`}
                    </p>
                  </div>
                  {dailyChallenges.streakDays > 0 && (
                    <span className="tnum text-[11px] font-medium text-accent">
                      {dailyChallenges.streakDays}d streak
                    </span>
                  )}
                </div>

                <div className="mt-3.5 grid gap-5 sm:grid-cols-3">
                  {dailyChallenges.challenges.map((bounty) => {
                    const pct = Math.min(
                      100,
                      Math.round((bounty.progress / Math.max(1, bounty.target)) * 100)
                    )
                    return (
                      <div key={bounty.id}>
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 font-medium',
                              bounty.completed ? 'text-accent' : 'text-text'
                            )}
                          >
                            {bounty.completed && <Check size={11} className="shrink-0" />}
                            {bounty.title}
                          </span>
                          <span className="tnum text-[11px] text-sub">
                            {bounty.progress}/{bounty.target}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-elevated/80">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all duration-300',
                              bounty.completed ? 'bg-accent' : 'bg-accent/75'
                            )}
                            style={{ width: `${Math.max(bounty.progress > 0 ? 6 : 0, pct)}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[10px] text-faint">{bounty.detail}</p>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Subtle Horizontal Game Styles Breakdown */}
              <div className="border-t border-line/40 pt-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xs font-medium text-text">Most-played game styles</h2>
                    <p className="mt-0.5 text-[11px] text-sub">
                      {arcadeAnalytics.favoriteGame
                        ? `Favorite: ${arcadeAnalytics.favoriteGame.meta.title} (${arcadeAnalytics.favoriteGame.score.plays} runs)`
                        : 'Play any arcade game to track your preferred styles.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenGames}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-sub transition-colors hover:text-accent"
                  >
                    <Gamepad2 size={12} /> Open Arcade
                  </button>
                </div>

                {arcadeAnalytics.categories.length > 0 ? (
                  <div className="mt-3.5 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                    {arcadeAnalytics.categories.slice(0, 6).map((cat) => {
                      const share = Math.round(
                        (cat.runs / Math.max(1, arcadeAnalytics.totalRuns)) * 100
                      )
                      return (
                        <div key={cat.category}>
                          <div className="flex items-baseline justify-between text-xs">
                            <span className="text-text">{cat.category}</span>
                            <span className="tnum text-[11px] text-sub">
                              {cat.runs} · {share}%
                            </span>
                          </div>
                          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-elevated/80">
                            <div
                              className="h-full rounded-full bg-accent/80 transition-all duration-300"
                              style={{ width: `${Math.max(5, share)}%` }}
                            />
                          </div>
                          <div className="tnum mt-1 flex items-center justify-between text-[10px] text-faint">
                            <span>{cat.topGame}</span>
                            <span>Best {cat.bestScore.toLocaleString()}</span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="mt-3 flex items-center justify-between gap-3 py-2 text-xs text-sub">
                    <span>No arcade runs yet.</span>
                    <button
                      type="button"
                      onClick={onOpenGames}
                      className="inline-flex items-center gap-1 text-accent hover:underline"
                    >
                      <Play size={11} /> Play a game
                    </button>
                  </div>
                )}
              </div>

              {/* Read-Only Infinite-Scroll Arcade Table */}
              <div className="border-t border-line/40 pt-5">
                <div className="mb-2.5 flex items-baseline justify-between">
                  <h2 className="text-xs font-medium text-text">Arcade leaderboard</h2>
                  <span className="tnum text-[11px] text-faint">
                    {GAMES.length} games · read-only
                  </span>
                </div>
                <div
                  ref={tableScrollRef}
                  className="max-h-[340px] overflow-y-auto overflow-x-hidden [overflow-anchor:none] [scrollbar-gutter:stable]"
                >
                  {tableRows.length > 0 ? (
                    <table className="w-full table-fixed text-left text-xs">
                      <colgroup>
                        <col className="w-[34%]" />
                        <col className="w-[20%]" />
                        <col className="w-[10%]" />
                        <col className="w-[14%]" />
                        <col className="w-[11%]" />
                        <col className="w-[11%]" />
                      </colgroup>
                      <thead className="sticky top-0 z-10 bg-surface/95 backdrop-blur-sm">
                        <tr className="border-b border-line/50 text-[10px] uppercase tracking-[0.12em] text-faint">
                          <th className="py-2 pr-3 font-medium">Game</th>
                          <th className="py-2 pr-3 font-medium">Style</th>
                          <th className="py-2 px-2 text-right font-medium">Runs</th>
                          <th className="py-2 px-2 text-right font-medium">Best</th>
                          <th className="py-2 px-2 text-right font-medium">WPM</th>
                          <th className="py-2 pl-2 text-right font-medium">Combo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tableRows.map((row) => {
                          if (row.kind !== 'games') return null
                          const g = row.data
                          return (
                            <tr
                              key={getRowKey(row)}
                              className="border-b border-line/25 last:border-0 hover:bg-surface/40"
                            >
                              <td className="truncate py-2 pr-3 font-medium text-text">
                                <span className="inline-flex max-w-full items-center gap-1.5">
                                  {g.score.isFavorite && (
                                    <Star size={10} className="shrink-0 fill-accent text-accent" />
                                  )}
                                  <span className="truncate">{g.title}</span>
                                </span>
                              </td>
                              <td className="truncate py-2 pr-3 text-sub">{g.category}</td>
                              <td className="tnum whitespace-nowrap py-2 px-2 text-right text-sub">
                                {g.score.plays}
                              </td>
                              <td className="tnum whitespace-nowrap py-2 px-2 text-right font-medium text-accent">
                                {g.score.bestScore.toLocaleString()}
                              </td>
                              <td className="tnum whitespace-nowrap py-2 px-2 text-right text-sub">
                                {g.score.bestWpm}
                              </td>
                              <td className="tnum whitespace-nowrap py-2 pl-2 text-right text-sub">
                                {g.score.bestCombo}×
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  ) : (
                    <p className="py-8 text-center text-xs text-sub">
                      {tableLoading ? 'Loading arcade stats...' : 'No arcade scores recorded yet.'}
                    </p>
                  )}
                  <InfiniteScrollFooter
                    sentinelRef={sentinelRef}
                    itemCount={tableRows.length}
                    totalCount={tableTotal}
                    loadingMore={loadingMore}
                    hasMore={hasMore}
                    loadMoreFailed={loadMoreFailed}
                    onLoadMore={loadMore}
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: KEYBOARD — Visual Keyboard Heatmap + Problem Keys + Missed Words */}
          {activeTab === 'keyboard' && (
            <div className="fade-up mt-6 space-y-7">
              {/* Interactive Keyboard Heatmap (Flat, Subtle, Full Width) */}
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xs font-medium text-text">Keyboard heatmap</h2>
                    <p className="mt-0.5 text-[11px] text-sub">
                      {keyboardHeat.size > 0
                        ? `${keyboardHeat.size} keys tracked · dimmer keys need focus, warmer keys are strongest.`
                        : 'Complete a typing test to map your per-key accuracy across the keyboard.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {keyboardHeat.size > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleResetKeyStats()}
                        className="btn btn-ghost !px-2.5 !py-1 !text-[11px]"
                        title="Reset key accuracy history"
                      >
                        <RotateCcw size={12} /> Reset
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={drillableWeakKeys.length === 0}
                      onClick={() => {
                        setActiveTrainingPack('weak-keys')
                        onOpenGames()
                      }}
                      className="btn btn-ghost !px-2.5 !py-1 !text-[11px] disabled:cursor-not-allowed disabled:opacity-40"
                      title="Activate My Weak Keys curriculum pack in Arcade games"
                    >
                      <Gamepad2 size={12} /> Train in Arcade
                    </button>
                    <button
                      type="button"
                      disabled={drillableWeakKeys.length === 0}
                      onClick={() => onPracticeWeakKeys(drillableWeakKeys)}
                      className="btn btn-accent !px-3 !py-1 !text-[11px] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Crosshair size={12} /> Practice weak keys
                    </button>
                  </div>
                </div>

                <div className="mt-4">
                  <VirtualKeyboard heat={keyboardHeat} />
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-line/35 pt-3 text-[10px] text-faint">
                  <span>
                    {drillableWeakKeys.length > 0
                      ? `Keys needing focus: ${drillableWeakKeys.map((k) => k.toUpperCase()).join(' · ')}`
                      : 'No weak keys detected yet'}
                  </span>
                  <div className="flex items-center gap-3 text-[10px]">
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-elevated ring-1 ring-line" /> No data
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-accent/40" /> Lower accuracy
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-accent" /> High accuracy
                    </span>
                  </div>
                </div>
              </div>

              {/* Keys with Issues + Frequent Missed Words (Clean 2-Column Editorial Split) */}
              <div className="grid gap-8 border-t border-line/40 pt-5 sm:grid-cols-2">
                {/* Problem Keys Diagnostic */}
                <div>
                  <div className="mb-3 flex items-baseline justify-between">
                    <div>
                      <h3 className="text-xs font-medium text-text">Keys with issues</h3>
                      <p className="mt-0.5 text-[11px] text-sub">
                        Sorted by lowest accuracy and highest miss count
                      </p>
                    </div>
                    {drillableWeakKeys.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onPracticeWeakKeys(drillableWeakKeys)}
                        className="text-[11px] font-medium text-accent hover:underline"
                      >
                        Drill keys
                      </button>
                    )}
                  </div>

                  {issueKeys.length > 0 ? (
                    <div className="divide-y divide-line/25">
                      {issueKeys.map((k) => {
                        const total = Math.max(1, k.hits + k.misses)
                        const errPct = Math.round((k.misses / total) * 100)
                        const keyLabel = k.key === ' ' ? 'SPACE' : k.key.toUpperCase()
                        return (
                          <div key={k.key} className="flex items-center gap-3 py-2 text-xs">
                            <span className="flex h-6 min-w-6 items-center justify-center rounded border border-line/60 bg-surface/60 px-1.5 font-mono text-[11px] font-semibold text-text">
                              {keyLabel}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="tnum flex items-baseline justify-between text-[11px]">
                                <span className="text-sub">
                                  <span className="text-error">{k.misses} miss</span> · {k.hits} hit
                                </span>
                                <span className="font-medium text-text">
                                  {k.accuracy.toFixed(1)}%
                                </span>
                              </div>
                              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-elevated/80">
                                <div
                                  className="h-full rounded-full bg-error/75"
                                  style={{ width: `${Math.max(8, errPct)}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="py-6 text-xs text-sub">
                      No problem keys recorded yet — complete a few typing tests to pinpoint tricky
                      keys.
                    </p>
                  )}
                </div>

                {/* Frequent Missed Words */}
                <div>
                  <div className="mb-3 flex items-baseline justify-between">
                    <div>
                      <h3 className="text-xs font-medium text-text">Frequent missed words</h3>
                      <p className="mt-0.5 text-[11px] text-sub">
                        Words that slowed down or broke accuracy
                      </p>
                    </div>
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
                        <tr className="border-b border-line/45 text-[10px] uppercase tracking-[0.12em] text-faint">
                          <th className="py-1.5 font-medium">Word</th>
                          <th className="py-1.5 text-right font-medium">Misses</th>
                          <th className="py-1.5 text-right font-medium">Last seen</th>
                        </tr>
                      </thead>
                      <tbody>
                        {missedWords.slice(0, 12).map((w) => (
                          <tr key={w.word} className="border-b border-line/25 last:border-0">
                            <td className="py-2 font-mono text-text">{w.word}</td>
                            <td className="tnum py-2 text-right font-medium text-error">
                              {w.misses}
                            </td>
                            <td className="py-2 text-right text-sub">
                              {timeAgo(w.last_missed_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="py-6 text-xs text-sub">
                      No missed words tracked yet — clean accuracy.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ACTIVITY — Recent Typing Tests & Read-Only Rank Milestones */}
          {activeTab === 'activity' && (
            <div className="fade-up mt-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setActivityView('tests')
                      if (tableScrollRef.current) tableScrollRef.current.scrollTop = 0
                    }}
                    className={cn(
                      'font-medium transition-colors',
                      activityView === 'tests' ? 'text-text' : 'text-faint hover:text-sub'
                    )}
                  >
                    Recent tests ({stats.total_tests})
                  </button>
                  <span className="text-line" aria-hidden="true">
                    /
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setActivityView('ranks')
                      if (tableScrollRef.current) tableScrollRef.current.scrollTop = 0
                    }}
                    className={cn(
                      'font-medium transition-colors',
                      activityView === 'ranks' ? 'text-text' : 'text-faint hover:text-sub'
                    )}
                  >
                    Rank milestones ({completedCount}/{LEVEL_COUNT})
                  </button>
                </div>
                <span className="text-[11px] text-faint">Read-only verified history</span>
              </div>

              <div
                ref={tableScrollRef}
                className="max-h-[420px] overflow-y-auto overflow-x-hidden [overflow-anchor:none] [scrollbar-gutter:stable]"
              >
                {tableRows.length > 0 ? (
                  <table className="w-full table-fixed text-left text-xs">
                    {activityView === 'tests' ? (
                      <colgroup>
                        <col className="w-[20%]" />
                        <col className="w-[18%]" />
                        <col className="w-[12%]" />
                        <col className="w-[12%]" />
                        <col className="w-[14%]" />
                        <col className="w-[12%]" />
                        <col className="w-[12%]" />
                      </colgroup>
                    ) : (
                      <colgroup>
                        <col className="w-[28%]" />
                        <col className="w-[18%]" />
                        <col className="w-[20%]" />
                        <col className="w-[18%]" />
                        <col className="w-[16%]" />
                      </colgroup>
                    )}
                    <thead className="sticky top-0 z-10 bg-surface/95 backdrop-blur-sm">
                      <tr className="border-b border-line/50 text-[10px] uppercase tracking-[0.12em] text-faint">
                        {activityView === 'tests' ? (
                          <>
                            <th className="py-2 pr-3 font-medium">When</th>
                            <th className="py-2 pr-3 font-medium">Mode</th>
                            <th className="py-2 px-2 text-right font-medium">WPM</th>
                            <th className="py-2 px-2 text-right font-medium">Raw</th>
                            <th className="py-2 px-2 text-right font-medium">Accuracy</th>
                            <th className="py-2 px-2 text-right font-medium">Time</th>
                            <th className="py-2 pl-2 text-right font-medium">Errors</th>
                          </>
                        ) : (
                          <>
                            <th className="py-2 pr-3 font-medium">Rank</th>
                            <th className="py-2 pr-3 font-medium">Tier</th>
                            <th className="py-2 px-2 text-right font-medium">Target</th>
                            <th className="py-2 px-2 text-right font-medium">Your Best</th>
                            <th className="py-2 pl-2 text-right font-medium">Status</th>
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
                              className="border-b border-line/25 last:border-0 hover:bg-surface/40"
                            >
                              <td className="whitespace-nowrap py-2 pr-3 text-sub">
                                {timeAgo(r.created_at)}
                              </td>
                              <td className="py-2 pr-3 text-sub">
                                {r.mode}
                                {r.mode_limit ? ` ${r.mode_limit}` : ''}
                              </td>
                              <td className="tnum py-2 px-2 text-right font-medium text-accent">
                                {r.wpm}
                              </td>
                              <td className="tnum py-2 px-2 text-right text-sub">{r.raw_wpm}</td>
                              <td className="tnum py-2 px-2 text-right text-sub">
                                {r.accuracy.toFixed(1)}%
                              </td>
                              <td className="tnum py-2 px-2 text-right text-sub">
                                {formatDuration(r.duration)}
                              </td>
                              <td className="tnum py-2 pl-2 text-right text-sub">{r.errors}</td>
                            </tr>
                          )
                        }

                        if (row.kind === 'ranks') {
                          const lv = row.data
                          const def = getLevel(lv.level)
                          const cleared = Boolean(lv.completed_at)
                          return (
                            <tr
                              key={getRowKey(row)}
                              className="border-b border-line/25 last:border-0 hover:bg-surface/40"
                            >
                              <td className="py-2 pr-3">
                                <span className="tnum font-medium text-text">Lv.{lv.level}</span>{' '}
                                <span className="text-sub">{def.name}</span>
                              </td>
                              <td className="py-2 pr-3 text-sub">{levelTier(lv.level)}</td>
                              <td className="tnum py-2 px-2 text-right text-sub">
                                {def.targetWpm} wpm · {def.targetAccuracy}%
                              </td>
                              <td className="tnum py-2 px-2 text-right text-text">
                                {lv.best_wpm > 0
                                  ? `${Math.round(lv.best_wpm)} wpm · ${lv.best_accuracy.toFixed(0)}%`
                                  : '—'}
                              </td>
                              <td
                                className={cn(
                                  'py-2 pl-2 text-right font-medium',
                                  cleared ? 'text-accent' : 'text-faint'
                                )}
                              >
                                {cleared ? 'Cleared' : 'Locked'}
                              </td>
                            </tr>
                          )
                        }
                        return null
                      })}
                    </tbody>
                  </table>
                ) : (
                  <p className="py-8 text-center text-xs text-sub">
                    {tableLoading
                      ? 'Loading activity...'
                      : activityView === 'tests'
                        ? 'No typing tests recorded yet.'
                        : 'No rank milestones available yet.'}
                  </p>
                )}

                <InfiniteScrollFooter
                  sentinelRef={sentinelRef}
                  itemCount={tableRows.length}
                  totalCount={tableTotal}
                  loadingMore={loadingMore}
                  hasMore={hasMore}
                  loadMoreFailed={loadMoreFailed}
                  onLoadMore={loadMore}
                />
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
