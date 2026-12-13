import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent
} from 'react'
import {
  Check,
  Download,
  Gamepad2,
  History,
  Inbox,
  KeyRound,
  Layers,
  Loader2,
  Pencil,
  RotateCcw,
  RotateCw,
  Search,
  Star,
  Trash2,
  Upload,
  WholeWord,
  X
} from 'lucide-react'
import { useLevelProgress } from '../../context/LevelProgressContext'
import {
  clearGameScoresInDb,
  loadGameScores,
  resetGameScore,
  updateGameScore,
  type GameHighScore,
  type GameId
} from '../../engine'
import {
  paginateArray,
  useInfiniteScroll,
  type InfiniteScrollPage
} from '../../hooks/useInfiniteScroll'
import {
  clearHistory,
  clearKeyStats,
  clearMissedWords,
  deleteKeyStat,
  deleteMissedWord,
  deleteResult,
  exportAllLocalData,
  getHistory,
  getHistoryPage,
  getKeyStats,
  getLevels,
  getMissedWords,
  getStats,
  importAllLocalData,
  resetAllLevels,
  resetLevelRecord,
  updateKeyStat,
  updateLevelRecord,
  updateMissedWord,
  updateResult
} from '../../lib/api'
import { getLevel } from '../../lib/levels'
import { cn, formatDuration, timeAgo } from '../../lib/utils'
import type { KeyStatRecord, LevelRecord, MissedWordRecord, TestResult } from '../../types'
import { GAMES } from '../games/registry'
import InfiniteScrollFooter from '../ui/InfiniteScrollFooter'

type DatasetId = 'history' | 'games' | 'levels' | 'words' | 'keys'

interface GameScoreRow {
  gameId: GameId
  title: string
  category: string
  score: GameHighScore
}

type DataRow =
  | { kind: 'history'; id: number; data: TestResult }
  | { kind: 'games'; id: GameId; data: GameScoreRow }
  | { kind: 'levels'; id: number; data: LevelRecord }
  | { kind: 'words'; id: string; data: MissedWordRecord }
  | { kind: 'keys'; id: string; data: KeyStatRecord }

interface SummaryCounts {
  history: number
  gamesPlayed: number
  levelsDone: number
  words: number
  keys: number
}

const DATASETS: { id: DatasetId; label: string; icon: typeof History }[] = [
  { id: 'history', label: 'Test History', icon: History },
  { id: 'games', label: 'Arcade Scores', icon: Gamepad2 },
  { id: 'levels', label: 'Levels', icon: Layers },
  { id: 'words', label: 'Missed Words', icon: WholeWord },
  { id: 'keys', label: 'Key Stats', icon: KeyRound }
]

const PAGE_SIZE = 20

const inputCls =
  'tnum w-full rounded-md border border-accent/50 bg-bg/80 px-2 py-1 text-xs text-text outline-none focus:border-accent'

export default function DataManagerTab() {
  const { refresh: refreshLevelContext } = useLevelProgress()
  const [dataset, setDataset] = useState<DatasetId>('history')
  const [query, setQuery] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)
  const [summary, setSummary] = useState<SummaryCounts>({
    history: 0,
    gamesPlayed: 0,
    levelsDone: 0,
    words: 0,
    keys: 0
  })

  // Inline editing state (one active row at a time across all datasets).
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [draft, setDraft] = useState<Record<string, string | boolean>>({})
  const [saving, setSaving] = useState(false)

  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const noticeTimerRef = useRef<number | null>(null)

  const showNotice = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    setNotice({ tone, text })
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current)
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3200)
  }, [])

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current)
    }
  }, [])

  const loadSummary = useCallback(async () => {
    try {
      const [stats, levels, words, keys] = await Promise.all([
        getStats(),
        getLevels(),
        getMissedWords(200),
        getKeyStats()
      ])
      const gameScores = loadGameScores()
      const gamesPlayed = Object.values(gameScores).filter((s) => s.plays > 0 || s.bestScore > 0).length
      setSummary({
        history: stats.total_tests,
        gamesPlayed,
        levelsDone: levels.filter((l) => Boolean(l.completed_at)).length,
        words: words.length,
        keys: keys.length
      })
    } catch {
      // Keep previous summary counts on read failure.
    }
  }, [])

  useEffect(() => {
    void loadSummary()
  }, [loadSummary])

  const normalizedQuery = query.trim().toLowerCase()
  const resetKey = `${dataset}::${normalizedQuery}`

  const fetchPage = useCallback(
    async (cursor: number | null, limit: number): Promise<InfiniteScrollPage<DataRow, number>> => {
      if (dataset === 'history') {
        if (!normalizedQuery) {
          const page = await getHistoryPage(cursor, limit)
          const rows: DataRow[] = page.results.map((item) => ({
            kind: 'history',
            id: item.id,
            data: item
          }))
          return {
            items: rows,
            nextCursor: page.results.at(-1)?.id ?? null,
            hasMore: page.has_more
          }
        }
        const all = await getHistory(500)
        const filtered = all.filter((item) => {
          const haystack = `${item.mode} ${item.mode_limit} ${item.wpm} wpm ${item.accuracy}% ${item.created_at}`.toLowerCase()
          return haystack.includes(normalizedQuery)
        })
        const page = paginateArray(filtered, cursor, limit)
        return {
          ...page,
          items: page.items.map((item) => ({ kind: 'history', id: item.id, data: item }))
        }
      }

      if (dataset === 'games') {
        const scores = loadGameScores()
        const all: GameScoreRow[] = GAMES.map((meta) => ({
          gameId: meta.id,
          title: meta.title,
          category: meta.accentBadge,
          score: scores[meta.id]
        })).sort(
          (a, b) =>
            Number(b.score.isFavorite) - Number(a.score.isFavorite) ||
            b.score.bestScore - a.score.bestScore ||
            a.title.localeCompare(b.title)
        )
        const filtered = normalizedQuery
          ? all.filter((row) =>
              `${row.title} ${row.gameId} ${row.category}`.toLowerCase().includes(normalizedQuery)
            )
          : all
        const page = paginateArray(filtered, cursor, limit)
        return {
          ...page,
          items: page.items.map((item) => ({ kind: 'games', id: item.gameId, data: item }))
        }
      }

      if (dataset === 'levels') {
        const all = await getLevels()
        const filtered = normalizedQuery
          ? all.filter((record) => {
              const def = getLevel(record.level)
              const status = record.completed_at ? 'completed passed' : 'pending incomplete'
              return `level ${record.level} ${def.name} ${def.difficulty} ${status}`
                .toLowerCase()
                .includes(normalizedQuery)
            })
          : all
        const page = paginateArray(filtered, cursor, limit)
        return {
          ...page,
          items: page.items.map((item) => ({ kind: 'levels', id: item.level, data: item }))
        }
      }

      if (dataset === 'words') {
        const all = await getMissedWords(200)
        const filtered = normalizedQuery
          ? all.filter((item) => item.word.toLowerCase().includes(normalizedQuery))
          : all
        const page = paginateArray(filtered, cursor, limit)
        return {
          ...page,
          items: page.items.map((item) => ({ kind: 'words', id: item.word, data: item }))
        }
      }

      const all = await getKeyStats()
      const filtered = normalizedQuery
        ? all.filter((item) => item.key.toLowerCase().includes(normalizedQuery))
        : all
      const page = paginateArray(filtered, cursor, limit)
      return {
        ...page,
        items: page.items.map((item) => ({ kind: 'keys', id: item.key, data: item }))
      }
    },
    [dataset, normalizedQuery]
  )

  const getRowKey = useCallback((row: DataRow) => `${row.kind}:${row.id}`, [])

  const {
    items: rows,
    total,
    loading,
    loadingMore,
    hasMore,
    error,
    loadMoreFailed,
    sentinelRef,
    refresh,
    loadMore,
    updateItem,
    removeItem,
    clearItems
  } = useInfiniteScroll<DataRow, number>({
    fetchPage,
    getKey: getRowKey,
    pageSize: PAGE_SIZE,
    rootMargin: '240px 0px',
    rootRef: scrollContainerRef,
    resetKey
  })

  const switchDataset = (next: DatasetId) => {
    setDataset(next)
    setEditingKey(null)
    setDraft({})
    setConfirmClear(false)
    if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0
  }

  const startEdit = (row: DataRow) => {
    const key = getRowKey(row)
    setEditingKey(key)
    if (row.kind === 'history') {
      setDraft({
        mode: row.data.mode,
        mode_limit: String(row.data.mode_limit),
        wpm: String(row.data.wpm),
        raw_wpm: String(row.data.raw_wpm),
        accuracy: String(row.data.accuracy),
        errors: String(row.data.errors),
        duration: String(Math.round(row.data.duration))
      })
    } else if (row.kind === 'games') {
      setDraft({
        bestScore: String(row.data.score.bestScore),
        bestWpm: String(row.data.score.bestWpm),
        bestCombo: String(row.data.score.bestCombo),
        plays: String(row.data.score.plays),
        isFavorite: row.data.score.isFavorite
      })
    } else if (row.kind === 'levels') {
      setDraft({
        best_wpm: String(Math.round(row.data.best_wpm)),
        best_accuracy: String(row.data.best_accuracy),
        attempts: String(row.data.attempts),
        completed: Boolean(row.data.completed_at)
      })
    } else if (row.kind === 'words') {
      setDraft({
        word: row.data.word,
        misses: String(row.data.misses)
      })
    } else {
      setDraft({
        hits: String(row.data.hits),
        misses: String(row.data.misses)
      })
    }
  }

  const cancelEdit = () => {
    setEditingKey(null)
    setDraft({})
  }

  const saveEdit = async (row: DataRow) => {
    if (saving) return
    setSaving(true)
    const key = getRowKey(row)
    try {
      if (row.kind === 'history') {
        const updated = await updateResult(row.id, {
          mode: String(draft.mode ?? row.data.mode),
          mode_limit: Number(draft.mode_limit),
          wpm: Number(draft.wpm),
          raw_wpm: Number(draft.raw_wpm),
          accuracy: Number(draft.accuracy),
          errors: Number(draft.errors),
          duration: Number(draft.duration)
        })
        if (updated) {
          updateItem(key, () => ({ kind: 'history', id: updated.id, data: updated }))
          showNotice('Test result updated.')
        }
      } else if (row.kind === 'games') {
        const updated = updateGameScore(row.id, {
          bestScore: Number(draft.bestScore),
          bestWpm: Number(draft.bestWpm),
          bestCombo: Number(draft.bestCombo),
          plays: Number(draft.plays),
          isFavorite: Boolean(draft.isFavorite)
        })
        updateItem(key, () => ({
          kind: 'games',
          id: row.id,
          data: { ...row.data, score: updated }
        }))
        showNotice(`${row.data.title} score updated.`)
      } else if (row.kind === 'levels') {
        const completed = Boolean(draft.completed)
        const updated = await updateLevelRecord(row.id, {
          best_wpm: Number(draft.best_wpm),
          best_accuracy: Number(draft.best_accuracy),
          attempts: Number(draft.attempts),
          completed_at: completed ? row.data.completed_at ?? new Date().toISOString() : null
        })
        updateItem(key, () => ({ kind: 'levels', id: updated.level, data: updated }))
        await refreshLevelContext()
        showNotice(`Level ${row.id} updated.`)
      } else if (row.kind === 'words') {
        const nextWord = String(draft.word ?? row.data.word)
        const updated = await updateMissedWord(row.id, {
          word: nextWord,
          misses: Number(draft.misses)
        })
        if (!updated) {
          showNotice('Enter a valid word (letters, apostrophe, or hyphen).', 'err')
          return
        }
        if (updated.word !== row.id) {
          await refresh()
        } else {
          updateItem(key, () => ({ kind: 'words', id: updated.word, data: updated }))
        }
        showNotice(`Saved "${updated.word}".`)
      } else {
        const updated = await updateKeyStat(row.id, {
          hits: Number(draft.hits),
          misses: Number(draft.misses)
        })
        if (updated) {
          updateItem(key, () => ({ kind: 'keys', id: updated.key, data: updated }))
          showNotice(`Key "${row.id.toUpperCase()}" stats updated.`)
        } else {
          removeItem(key)
          showNotice(`Key "${row.id.toUpperCase()}" cleared.`)
        }
      }
      cancelEdit()
      void loadSummary()
    } catch (cause) {
      showNotice(cause instanceof Error ? cause.message : 'Could not save changes.', 'err')
    } finally {
      setSaving(false)
    }
  }

  const handleEditKeyDown = (event: KeyboardEvent, row: DataRow) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      void saveEdit(row)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      cancelEdit()
    }
  }

  const handleDeleteOrReset = async (row: DataRow) => {
    const key = getRowKey(row)
    if (editingKey === key) cancelEdit()
    try {
      if (row.kind === 'history') {
        await deleteResult(row.id)
        removeItem(key)
        showNotice('Test record deleted.')
      } else if (row.kind === 'games') {
        const cleared = resetGameScore(row.id)
        updateItem(key, () => ({
          kind: 'games',
          id: row.id,
          data: { ...row.data, score: cleared }
        }))
        showNotice(`${row.data.title} stats reset.`)
      } else if (row.kind === 'levels') {
        const cleared = await resetLevelRecord(row.id)
        updateItem(key, () => ({ kind: 'levels', id: cleared.level, data: cleared }))
        await refreshLevelContext()
        showNotice(`Level ${row.id} reset.`)
      } else if (row.kind === 'words') {
        await deleteMissedWord(row.id)
        removeItem(key)
        showNotice(`Removed "${row.id}".`)
      } else {
        await deleteKeyStat(row.id)
        removeItem(key)
        showNotice(`Removed key "${row.id.toUpperCase()}".`)
      }
      void loadSummary()
    } catch (cause) {
      showNotice(cause instanceof Error ? cause.message : 'Action failed.', 'err')
    }
  }

  const handleToggleFavorite = (row: Extract<DataRow, { kind: 'games' }>) => {
    const updated = updateGameScore(row.id, { isFavorite: !row.data.score.isFavorite })
    updateItem(getRowKey(row), () => ({
      kind: 'games',
      id: row.id,
      data: { ...row.data, score: updated }
    }))
  }

  const handleClearDataset = async () => {
    try {
      if (dataset === 'history') {
        await clearHistory()
        clearItems()
        showNotice('All test history deleted.')
      } else if (dataset === 'games') {
        await clearGameScoresInDb()
        await refresh()
        showNotice('All arcade game scores reset.')
      } else if (dataset === 'levels') {
        await resetAllLevels()
        await refreshLevelContext()
        await refresh()
        showNotice('All level progress reset.')
      } else if (dataset === 'words') {
        await clearMissedWords()
        clearItems()
        showNotice('All missed words cleared.')
      } else {
        await clearKeyStats()
        clearItems()
        showNotice('All key statistics cleared.')
      }
      setConfirmClear(false)
      cancelEdit()
      void loadSummary()
    } catch (cause) {
      showNotice(cause instanceof Error ? cause.message : 'Could not clear dataset.', 'err')
    }
  }

  const handleExport = () => {
    try {
      const json = exportAllLocalData()
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `typingzone-backup-${new Date().toISOString().slice(0, 10)}.json`
      anchor.click()
      URL.revokeObjectURL(url)
      showNotice('Backup downloaded.')
    } catch {
      showNotice('Could not export backup.', 'err')
    }
  }

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const { importedKeys } = importAllLocalData(text)
      await Promise.all([refresh(), refreshLevelContext(), loadSummary()])
      showNotice(`Restored ${importedKeys} data store${importedKeys === 1 ? '' : 's'} from backup.`)
    } catch (cause) {
      showNotice(cause instanceof Error ? cause.message : 'Import failed.', 'err')
    }
  }

  const activeMeta = useMemo(
    () => DATASETS.find((entry) => entry.id === dataset) ?? DATASETS[0],
    [dataset]
  )

  const clearVerb = dataset === 'games' || dataset === 'levels' ? 'Reset all' : 'Clear all'

  return (
    <div className="fade-up flex flex-col gap-5">
      {/* Compact storage summary strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Test results', value: summary.history },
          { label: 'Games with scores', value: summary.gamesPlayed },
          { label: 'Levels cleared', value: summary.levelsDone },
          { label: 'Words & key stats', value: summary.words + summary.keys }
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-xl border border-line/50 bg-surface/75 px-4 py-3.5"
          >
            <div className="tnum text-xl font-semibold text-text">
              {metric.value.toLocaleString()}
            </div>
            <div className="mt-1 text-[10px] font-medium uppercase tracking-[0.15em] text-sub">
              {metric.label}
            </div>
          </div>
        ))}
      </div>

      {/* Main data workspace */}
      <div className="overflow-hidden rounded-2xl border border-line/50 bg-surface/75">
        {/* Dataset switcher + backup actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/60 px-4 py-3">
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Datasets">
            {DATASETS.map((tab) => {
              const Icon = tab.icon
              const active = dataset === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchDataset(tab.id)}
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

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="btn btn-ghost !py-1.5 whitespace-nowrap text-xs"
              onClick={handleExport}
            >
              <Download size={13} /> Export
            </button>
            <button
              type="button"
              className="btn btn-ghost !py-1.5 whitespace-nowrap text-xs"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={13} /> Import
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(event) => void handleImportFile(event)}
            />
          </div>
        </div>

        {/* Search + Refresh + Clear bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/40 bg-elevated/15 px-4 py-2.5">
          <div className="relative min-w-[210px] flex-1 max-w-sm">
            <Search
              size={13}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
            />
            <input
              type="text"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setEditingKey(null)
              }}
              placeholder={`Filter ${activeMeta.label.toLowerCase()}…`}
              className="w-full rounded-lg border border-line/60 bg-bg/60 py-1.5 pl-8 pr-8 text-xs text-text placeholder:text-faint outline-none transition-colors focus:border-accent"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-faint hover:text-text"
              >
                <X size={12} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {notice && (
              <span
                className={cn(
                  'text-[11px] font-medium',
                  notice.tone === 'err' ? 'text-error' : 'text-accent'
                )}
              >
                {notice.text}
              </span>
            )}
            <button
              type="button"
              className="btn btn-ghost !py-1.5 whitespace-nowrap text-xs"
              onClick={() => void Promise.all([refresh(), loadSummary()])}
              disabled={loading}
            >
              <RotateCw size={13} className={loading ? 'animate-spin' : undefined} /> Refresh
            </button>
            {confirmClear ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  className="btn !py-1.5 whitespace-nowrap border-error/50 bg-error/15 text-xs text-error hover:bg-error/25"
                  onClick={() => void handleClearDataset()}
                >
                  Confirm {clearVerb.toLowerCase()}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost !py-1.5 whitespace-nowrap text-xs"
                  onClick={() => setConfirmClear(false)}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-ghost !py-1.5 whitespace-nowrap text-xs text-error hover:border-error/40"
                onClick={() => setConfirmClear(true)}
                disabled={!rows.length}
              >
                <Trash2 size={13} /> {clearVerb}
              </button>
            )}
          </div>
        </div>

        {/* Error banner */}
        {error && (
          <div className="flex items-center justify-between gap-2 border-b border-error/30 bg-error/10 px-4 py-2.5 text-xs text-error">
            <span>{error}</span>
            <button
              type="button"
              className="btn btn-ghost !border-error/30 !py-1 text-xs"
              onClick={() => void refresh()}
            >
              Retry
            </button>
          </div>
        )}

        {/* Lightweight bounded infinite-scroll table */}
        <div
          ref={scrollContainerRef}
          className="max-h-[520px] overflow-y-auto overflow-x-auto"
        >
          {rows.length > 0 ? (
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-surface/95 backdrop-blur-sm">
                <tr className="border-b border-line/70 text-[10px] uppercase tracking-[0.14em] text-sub">
                  {dataset === 'history' && (
                    <>
                      <th className="px-4 py-2.5 font-medium">When</th>
                      <th className="px-4 py-2.5 font-medium">Mode</th>
                      <th className="px-4 py-2.5 text-right font-medium">WPM</th>
                      <th className="px-4 py-2.5 text-right font-medium">Raw</th>
                      <th className="px-4 py-2.5 text-right font-medium">Accuracy</th>
                      <th className="px-4 py-2.5 text-right font-medium">Errors</th>
                      <th className="px-4 py-2.5 text-right font-medium">Time</th>
                      <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                    </>
                  )}
                  {dataset === 'games' && (
                    <>
                      <th className="px-4 py-2.5 font-medium">Game</th>
                      <th className="px-4 py-2.5 text-right font-medium">Best Score</th>
                      <th className="px-4 py-2.5 text-right font-medium">Best WPM</th>
                      <th className="px-4 py-2.5 text-right font-medium">Max Combo</th>
                      <th className="px-4 py-2.5 text-right font-medium">Plays</th>
                      <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                    </>
                  )}
                  {dataset === 'levels' && (
                    <>
                      <th className="px-4 py-2.5 font-medium">Level</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-4 py-2.5 text-right font-medium">Best WPM</th>
                      <th className="px-4 py-2.5 text-right font-medium">Best Acc</th>
                      <th className="px-4 py-2.5 text-right font-medium">Attempts</th>
                      <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                    </>
                  )}
                  {dataset === 'words' && (
                    <>
                      <th className="px-4 py-2.5 font-medium">Word</th>
                      <th className="px-4 py-2.5 text-right font-medium">Misses</th>
                      <th className="px-4 py-2.5 font-medium">Last Missed</th>
                      <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                    </>
                  )}
                  {dataset === 'keys' && (
                    <>
                      <th className="px-4 py-2.5 font-medium">Key</th>
                      <th className="px-4 py-2.5 text-right font-medium">Hits</th>
                      <th className="px-4 py-2.5 text-right font-medium">Misses</th>
                      <th className="px-4 py-2.5 text-right font-medium">Accuracy</th>
                      <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                    </>
                  )}
                </tr>
              </thead>

              <tbody>
                {rows.map((row) => {
                  const rowKey = getRowKey(row)
                  const isEditing = editingKey === rowKey

                  if (row.kind === 'history') {
                    const r = row.data
                    return (
                      <tr
                        key={rowKey}
                        className="border-b border-line/30 transition-colors last:border-0 hover:bg-elevated/35"
                      >
                        <td className="whitespace-nowrap px-4 py-2.5 text-sub">
                          {timeAgo(r.created_at)}
                        </td>
                        <td className="px-4 py-2.5 text-sub">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={String(draft.mode ?? '')}
                                onChange={(e) => setDraft({ ...draft, mode: e.target.value })}
                                onKeyDown={(e) => handleEditKeyDown(e, row)}
                                className={cn(inputCls, 'w-20')}
                                aria-label="Mode"
                              />
                              <input
                                type="number"
                                min={0}
                                value={String(draft.mode_limit ?? '')}
                                onChange={(e) => setDraft({ ...draft, mode_limit: e.target.value })}
                                onKeyDown={(e) => handleEditKeyDown(e, row)}
                                className={cn(inputCls, 'w-14 text-right')}
                                aria-label="Mode limit"
                              />
                            </div>
                          ) : (
                            <span>
                              {r.mode}
                              {r.mode_limit ? ` ${r.mode_limit}` : ''}
                            </span>
                          )}
                        </td>
                        <td className="tnum px-4 py-2.5 text-right font-semibold text-accent">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              max={500}
                              value={String(draft.wpm ?? '')}
                              onChange={(e) => setDraft({ ...draft, wpm: e.target.value })}
                              onKeyDown={(e) => handleEditKeyDown(e, row)}
                              className={cn(inputCls, 'ml-auto w-16 text-right')}
                              aria-label="WPM"
                            />
                          ) : (
                            r.wpm
                          )}
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-sub">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              max={600}
                              value={String(draft.raw_wpm ?? '')}
                              onChange={(e) => setDraft({ ...draft, raw_wpm: e.target.value })}
                              onKeyDown={(e) => handleEditKeyDown(e, row)}
                              className={cn(inputCls, 'ml-auto w-16 text-right')}
                              aria-label="Raw WPM"
                            />
                          ) : (
                            r.raw_wpm
                          )}
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-sub">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step="0.1"
                              value={String(draft.accuracy ?? '')}
                              onChange={(e) => setDraft({ ...draft, accuracy: e.target.value })}
                              onKeyDown={(e) => handleEditKeyDown(e, row)}
                              className={cn(inputCls, 'ml-auto w-16 text-right')}
                              aria-label="Accuracy"
                            />
                          ) : (
                            `${r.accuracy.toFixed(1)}%`
                          )}
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-sub">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              value={String(draft.errors ?? '')}
                              onChange={(e) => setDraft({ ...draft, errors: e.target.value })}
                              onKeyDown={(e) => handleEditKeyDown(e, row)}
                              className={cn(inputCls, 'ml-auto w-14 text-right')}
                              aria-label="Errors"
                            />
                          ) : (
                            r.errors
                          )}
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-sub">
                          {isEditing ? (
                            <input
                              type="number"
                              min={1}
                              value={String(draft.duration ?? '')}
                              onChange={(e) => setDraft({ ...draft, duration: e.target.value })}
                              onKeyDown={(e) => handleEditKeyDown(e, row)}
                              className={cn(inputCls, 'ml-auto w-16 text-right')}
                              aria-label="Duration seconds"
                            />
                          ) : (
                            formatDuration(r.duration)
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          <RowActions
                            isEditing={isEditing}
                            saving={saving}
                            onEdit={() => startEdit(row)}
                            onSave={() => void saveEdit(row)}
                            onCancel={cancelEdit}
                            onDelete={() => void handleDeleteOrReset(row)}
                            deleteLabel="Delete result"
                          />
                        </td>
                      </tr>
                    )
                  }

                  if (row.kind === 'games') {
                    const g = row.data
                    return (
                      <tr
                        key={rowKey}
                        className="border-b border-line/30 transition-colors last:border-0 hover:bg-elevated/35"
                      >
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleFavorite(row)}
                              className={cn(
                                'rounded p-0.5 transition-colors',
                                g.score.isFavorite
                                  ? 'text-accent'
                                  : 'text-faint hover:text-sub'
                              )}
                              aria-label={`Toggle favorite for ${g.title}`}
                            >
                              <Star
                                size={13}
                                fill={g.score.isFavorite ? 'currentColor' : 'none'}
                              />
                            </button>
                            <span className="font-medium text-text">{g.title}</span>
                            <span className="text-[10px] text-faint">{g.category}</span>
                          </div>
                        </td>
                        <td className="tnum px-4 py-2.5 text-right font-semibold text-accent">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              value={String(draft.bestScore ?? '')}
                              onChange={(e) => setDraft({ ...draft, bestScore: e.target.value })}
                              onKeyDown={(e) => handleEditKeyDown(e, row)}
                              className={cn(inputCls, 'ml-auto w-20 text-right')}
                              aria-label="Best score"
                            />
                          ) : (
                            g.score.bestScore.toLocaleString()
                          )}
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-sub">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              max={500}
                              value={String(draft.bestWpm ?? '')}
                              onChange={(e) => setDraft({ ...draft, bestWpm: e.target.value })}
                              onKeyDown={(e) => handleEditKeyDown(e, row)}
                              className={cn(inputCls, 'ml-auto w-16 text-right')}
                              aria-label="Best WPM"
                            />
                          ) : (
                            g.score.bestWpm
                          )}
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-sub">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              value={String(draft.bestCombo ?? '')}
                              onChange={(e) => setDraft({ ...draft, bestCombo: e.target.value })}
                              onKeyDown={(e) => handleEditKeyDown(e, row)}
                              className={cn(inputCls, 'ml-auto w-16 text-right')}
                              aria-label="Best combo"
                            />
                          ) : (
                            `${g.score.bestCombo}×`
                          )}
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-sub">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              value={String(draft.plays ?? '')}
                              onChange={(e) => setDraft({ ...draft, plays: e.target.value })}
                              onKeyDown={(e) => handleEditKeyDown(e, row)}
                              className={cn(inputCls, 'ml-auto w-14 text-right')}
                              aria-label="Plays"
                            />
                          ) : (
                            g.score.plays
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          <RowActions
                            isEditing={isEditing}
                            saving={saving}
                            onEdit={() => startEdit(row)}
                            onSave={() => void saveEdit(row)}
                            onCancel={cancelEdit}
                            onDelete={() => void handleDeleteOrReset(row)}
                            deleteLabel={`Reset ${g.title} score`}
                            isReset
                          />
                        </td>
                      </tr>
                    )
                  }

                  if (row.kind === 'levels') {
                    const lv = row.data
                    const def = getLevel(lv.level)
                    return (
                      <tr
                        key={rowKey}
                        className="border-b border-line/30 transition-colors last:border-0 hover:bg-elevated/35"
                      >
                        <td className="px-4 py-2.5">
                          <span className="tnum font-semibold text-text">Lv.{lv.level}</span>{' '}
                          <span className="text-sub">{def.name}</span>
                          <span className="ml-2 text-[10px] text-faint">
                            target {def.targetWpm} wpm
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          {isEditing ? (
                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-text">
                              <input
                                type="checkbox"
                                checked={Boolean(draft.completed)}
                                onChange={(e) => setDraft({ ...draft, completed: e.target.checked })}
                                className="accent-[var(--c-accent)]"
                              />
                              Completed
                            </label>
                          ) : (
                            <span
                              className={cn(
                                'text-[11px] font-medium',
                                lv.completed_at ? 'text-accent' : 'text-faint'
                              )}
                            >
                              {lv.completed_at ? 'Cleared' : 'Pending'}
                            </span>
                          )}
                        </td>
                        <td className="tnum px-4 py-2.5 text-right font-semibold text-text">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              max={500}
                              value={String(draft.best_wpm ?? '')}
                              onChange={(e) => setDraft({ ...draft, best_wpm: e.target.value })}
                              onKeyDown={(e) => handleEditKeyDown(e, row)}
                              className={cn(inputCls, 'ml-auto w-16 text-right')}
                              aria-label="Best WPM"
                            />
                          ) : (
                            Math.round(lv.best_wpm)
                          )}
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-sub">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step="0.1"
                              value={String(draft.best_accuracy ?? '')}
                              onChange={(e) =>
                                setDraft({ ...draft, best_accuracy: e.target.value })
                              }
                              onKeyDown={(e) => handleEditKeyDown(e, row)}
                              className={cn(inputCls, 'ml-auto w-16 text-right')}
                              aria-label="Best accuracy"
                            />
                          ) : (
                            `${lv.best_accuracy.toFixed(1)}%`
                          )}
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-sub">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              value={String(draft.attempts ?? '')}
                              onChange={(e) => setDraft({ ...draft, attempts: e.target.value })}
                              onKeyDown={(e) => handleEditKeyDown(e, row)}
                              className={cn(inputCls, 'ml-auto w-14 text-right')}
                              aria-label="Attempts"
                            />
                          ) : (
                            lv.attempts
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          <RowActions
                            isEditing={isEditing}
                            saving={saving}
                            onEdit={() => startEdit(row)}
                            onSave={() => void saveEdit(row)}
                            onCancel={cancelEdit}
                            onDelete={() => void handleDeleteOrReset(row)}
                            deleteLabel={`Reset level ${lv.level}`}
                            isReset
                          />
                        </td>
                      </tr>
                    )
                  }

                  if (row.kind === 'words') {
                    const w = row.data
                    return (
                      <tr
                        key={rowKey}
                        className="border-b border-line/30 transition-colors last:border-0 hover:bg-elevated/35"
                      >
                        <td className="px-4 py-2.5 font-mono font-medium text-text">
                          {isEditing ? (
                            <input
                              type="text"
                              value={String(draft.word ?? '')}
                              onChange={(e) => setDraft({ ...draft, word: e.target.value })}
                              onKeyDown={(e) => handleEditKeyDown(e, row)}
                              className={cn(inputCls, 'w-40 font-mono')}
                              aria-label="Word"
                            />
                          ) : (
                            w.word
                          )}
                        </td>
                        <td className="tnum px-4 py-2.5 text-right font-semibold text-error">
                          {isEditing ? (
                            <input
                              type="number"
                              min={1}
                              value={String(draft.misses ?? '')}
                              onChange={(e) => setDraft({ ...draft, misses: e.target.value })}
                              onKeyDown={(e) => handleEditKeyDown(e, row)}
                              className={cn(inputCls, 'ml-auto w-16 text-right')}
                              aria-label="Misses"
                            />
                          ) : (
                            w.misses
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-sub">
                          {timeAgo(w.last_missed_at)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          <RowActions
                            isEditing={isEditing}
                            saving={saving}
                            onEdit={() => startEdit(row)}
                            onSave={() => void saveEdit(row)}
                            onCancel={cancelEdit}
                            onDelete={() => void handleDeleteOrReset(row)}
                            deleteLabel={`Delete word ${w.word}`}
                          />
                        </td>
                      </tr>
                    )
                  }

                  const k = row.data
                  return (
                    <tr
                      key={rowKey}
                      className="border-b border-line/30 transition-colors last:border-0 hover:bg-elevated/35"
                    >
                      <td className="px-4 py-2.5">
                        <span className="inline-flex h-6 min-w-6 items-center justify-center rounded border border-line/70 bg-elevated/50 px-1.5 font-mono text-xs font-semibold uppercase text-text">
                          {k.key === ' ' ? 'SPACE' : k.key}
                        </span>
                      </td>
                      <td className="tnum px-4 py-2.5 text-right text-text">
                        {isEditing ? (
                          <input
                            type="number"
                            min={0}
                            value={String(draft.hits ?? '')}
                            onChange={(e) => setDraft({ ...draft, hits: e.target.value })}
                            onKeyDown={(e) => handleEditKeyDown(e, row)}
                            className={cn(inputCls, 'ml-auto w-16 text-right')}
                            aria-label="Hits"
                          />
                        ) : (
                          k.hits.toLocaleString()
                        )}
                      </td>
                      <td className="tnum px-4 py-2.5 text-right text-error">
                        {isEditing ? (
                          <input
                            type="number"
                            min={0}
                            value={String(draft.misses ?? '')}
                            onChange={(e) => setDraft({ ...draft, misses: e.target.value })}
                            onKeyDown={(e) => handleEditKeyDown(e, row)}
                            className={cn(inputCls, 'ml-auto w-16 text-right')}
                            aria-label="Misses"
                          />
                        ) : (
                          k.misses.toLocaleString()
                        )}
                      </td>
                      <td className="tnum px-4 py-2.5 text-right font-semibold text-accent">
                        {k.accuracy.toFixed(1)}%
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <RowActions
                          isEditing={isEditing}
                          saving={saving}
                          onEdit={() => startEdit(row)}
                          onSave={() => void saveEdit(row)}
                          onCancel={cancelEdit}
                          onDelete={() => void handleDeleteOrReset(row)}
                          deleteLabel={`Delete key ${k.key}`}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-elevated text-faint">
                {loading ? <Loader2 size={20} className="animate-spin" /> : <Inbox size={20} />}
              </div>
              <p className="text-sm font-medium text-text">
                {loading
                  ? `Loading ${activeMeta.label.toLowerCase()}…`
                  : normalizedQuery
                    ? 'No matching records found'
                    : `No ${activeMeta.label.toLowerCase()} recorded yet`}
              </p>
              <p className="text-xs text-sub">
                {normalizedQuery
                  ? 'Try clearing your search filter.'
                  : 'Play a game or complete a typing session to populate local records.'}
              </p>
            </div>
          )}

          <InfiniteScrollFooter
            sentinelRef={sentinelRef}
            loadingMore={loadingMore}
            loadMoreFailed={loadMoreFailed}
            hasMore={hasMore}
            itemCount={rows.length}
            totalCount={total}
            endLabel={`End of ${activeMeta.label.toLowerCase()}`}
            onLoadMore={loadMore}
          />
        </div>
      </div>
    </div>
  )
}

function RowActions({
  isEditing,
  saving,
  onEdit,
  onSave,
  onCancel,
  onDelete,
  deleteLabel,
  isReset = false
}: {
  isEditing: boolean
  saving: boolean
  onEdit: () => void
  onSave: () => void
  onCancel: () => void
  onDelete: () => void
  deleteLabel: string
  isReset?: boolean
}) {
  if (isEditing) {
    return (
      <div className="inline-flex items-center gap-1">
        <button
          type="button"
          disabled={saving}
          onClick={onSave}
          className="rounded-md bg-accent-soft p-1.5 text-accent transition-colors hover:bg-accent hover:text-bg"
          aria-label="Save changes"
          title="Save (Enter)"
        >
          <Check size={13} />
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={onCancel}
          className="rounded-md p-1.5 text-sub transition-colors hover:bg-elevated hover:text-text"
          aria-label="Cancel editing"
          title="Cancel (Esc)"
        >
          <X size={13} />
        </button>
      </div>
    )
  }

  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={onEdit}
        className="rounded-md p-1.5 text-sub transition-colors hover:bg-elevated hover:text-accent"
        aria-label="Edit record"
        title="Edit"
      >
        <Pencil size={13} />
      </button>
      <button
        type="button"
        onClick={onDelete}
        className="rounded-md p-1.5 text-sub transition-colors hover:bg-error/15 hover:text-error"
        aria-label={deleteLabel}
        title={isReset ? 'Reset' : 'Delete'}
      >
        {isReset ? <RotateCcw size={13} /> : <Trash2 size={13} />}
      </button>
    </div>
  )
}
