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
  Lock,
  Pencil,
  Plus,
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
  toggleFavoriteGameInDb,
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
  recordMissedWords,
  resetAllLevels,
  resetLevelRecord,
  updateMissedWord
} from '../../lib/api'
import { subscribeDataChange } from '../../lib/dataBus'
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

const DATASETS: { id: DatasetId; label: string; icon: typeof History; locked: boolean }[] = [
  { id: 'history', label: 'Test History', icon: History, locked: true },
  { id: 'games', label: 'Arcade Scores', icon: Gamepad2, locked: true },
  { id: 'levels', label: 'Levels', icon: Layers, locked: true },
  { id: 'words', label: 'Practice Words', icon: WholeWord, locked: false },
  { id: 'keys', label: 'Key Stats', icon: KeyRound, locked: true }
]

const PAGE_SIZE = 20

const inputCls =
  'tnum w-full rounded-md border border-accent/50 bg-bg/80 px-2 py-1 text-xs text-text outline-none focus:border-accent'

export default function DataManagerTab() {
  const { refresh: refreshLevelContext } = useLevelProgress()
  const [dataset, setDataset] = useState<DatasetId>('history')
  const [query, setQuery] = useState('')
  const [newWordInput, setNewWordInput] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)
  const [summary, setSummary] = useState<SummaryCounts>({
    history: 0,
    gamesPlayed: 0,
    levelsDone: 0,
    words: 0,
    keys: 0
  })

  // Inline editing is strictly scoped to custom Practice/Missed Words data only.
  // Verified scores, test history, key telemetry, and rank levels cannot be forged.
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [draftWord, setDraftWord] = useState('')
  const [draftMisses, setDraftMisses] = useState('1')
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
      const gamesPlayed = Object.values(gameScores).filter(
        (s) => s.plays > 0 || s.bestScore > 0
      ).length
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
          const haystack =
            `${item.mode} ${item.mode_limit} ${item.wpm} wpm ${item.accuracy}% ${item.created_at}`.toLowerCase()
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
              const status = record.completed_at ? 'completed cleared passed' : 'pending locked'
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

  // Keep counts live whenever tests, games, levels, or words update elsewhere.
  useEffect(() => {
    return subscribeDataChange(['results', 'games', 'levels', 'words', 'keys'], () => {
      void loadSummary()
    })
  }, [loadSummary])

  const switchDataset = (next: DatasetId) => {
    setDataset(next)
    setEditingKey(null)
    setConfirmClear(false)
    if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0
  }

  const startEditWord = (row: Extract<DataRow, { kind: 'words' }>) => {
    setEditingKey(getRowKey(row))
    setDraftWord(row.data.word)
    setDraftMisses(String(row.data.misses))
  }

  const cancelEdit = () => {
    setEditingKey(null)
    setDraftWord('')
    setDraftMisses('1')
  }

  const saveEditWord = async (row: Extract<DataRow, { kind: 'words' }>) => {
    if (saving) return
    setSaving(true)
    const key = getRowKey(row)
    try {
      const updated = await updateMissedWord(row.id, {
        word: draftWord,
        misses: Number(draftMisses)
      })
      if (!updated) {
        showNotice('Enter a valid word using letters, apostrophes, or hyphens.', 'err')
        return
      }
      if (updated.word !== row.id) {
        await refresh()
      } else {
        updateItem(key, () => ({ kind: 'words', id: updated.word, data: updated }))
      }
      cancelEdit()
      showNotice(`Updated practice word "${updated.word}".`)
    } catch (cause) {
      showNotice(cause instanceof Error ? cause.message : 'Could not update word.', 'err')
    } finally {
      setSaving(false)
    }
  }

  const handleAddPracticeWord = async () => {
    const clean = newWordInput.trim()
    if (!clean) return
    await recordMissedWords([clean])
    setNewWordInput('')
    await refresh()
    showNotice(`Added "${clean.toLowerCase()}" to practice words.`)
  }

  const handleWordKeyDown = (event: KeyboardEvent, row: Extract<DataRow, { kind: 'words' }>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      void saveEditWord(row)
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
        showNotice(`Cleared telemetry for key "${row.id.toUpperCase()}".`)
      }
    } catch (cause) {
      showNotice(cause instanceof Error ? cause.message : 'Action failed.', 'err')
    }
  }

  const handleToggleFavorite = async (row: Extract<DataRow, { kind: 'games' }>) => {
    const updated = await toggleFavoriteGameInDb(row.id)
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
        showNotice('All practice words cleared.')
      } else {
        await clearKeyStats()
        clearItems()
        showNotice('All key statistics cleared.')
      }
      setConfirmClear(false)
      cancelEdit()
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

        {/* Integrity / Add-word bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/40 bg-elevated/15 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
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

            {dataset === 'words' ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newWordInput}
                  onChange={(e) => setNewWordInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      void handleAddPracticeWord()
                    }
                  }}
                  placeholder="Add word to drill…"
                  className="w-40 rounded-lg border border-line/60 bg-bg/60 px-2.5 py-1.5 text-xs text-text placeholder:text-faint outline-none focus:border-accent"
                />
                <button
                  type="button"
                  onClick={() => void handleAddPracticeWord()}
                  disabled={!newWordInput.trim()}
                  className="btn btn-accent !py-1.5 whitespace-nowrap text-xs"
                >
                  <Plus size={13} /> Add
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[11px] text-sub">
                <Lock size={12} className="text-faint" />
                Verified performance records are read-only — delete or reset only.
              </span>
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
        <div ref={scrollContainerRef} className="max-h-[520px] overflow-y-auto overflow-x-auto">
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
                      <th className="px-4 py-2.5 text-right font-medium">Action</th>
                    </>
                  )}
                  {dataset === 'games' && (
                    <>
                      <th className="px-4 py-2.5 font-medium">Game</th>
                      <th className="px-4 py-2.5 text-right font-medium">Best Score</th>
                      <th className="px-4 py-2.5 text-right font-medium">Best WPM</th>
                      <th className="px-4 py-2.5 text-right font-medium">Max Combo</th>
                      <th className="px-4 py-2.5 text-right font-medium">Runs</th>
                      <th className="px-4 py-2.5 text-right font-medium">Action</th>
                    </>
                  )}
                  {dataset === 'levels' && (
                    <>
                      <th className="px-4 py-2.5 font-medium">Rank Level</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-4 py-2.5 text-right font-medium">Best WPM</th>
                      <th className="px-4 py-2.5 text-right font-medium">Best Acc</th>
                      <th className="px-4 py-2.5 text-right font-medium">Attempts</th>
                      <th className="px-4 py-2.5 text-right font-medium">Action</th>
                    </>
                  )}
                  {dataset === 'words' && (
                    <>
                      <th className="px-4 py-2.5 font-medium">Word</th>
                      <th className="px-4 py-2.5 text-right font-medium">Weight / Misses</th>
                      <th className="px-4 py-2.5 font-medium">Last Updated</th>
                      <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                    </>
                  )}
                  {dataset === 'keys' && (
                    <>
                      <th className="px-4 py-2.5 font-medium">Key</th>
                      <th className="px-4 py-2.5 text-right font-medium">Hits</th>
                      <th className="px-4 py-2.5 text-right font-medium">Misses</th>
                      <th className="px-4 py-2.5 text-right font-medium">Accuracy</th>
                      <th className="px-4 py-2.5 text-right font-medium">Action</th>
                    </>
                  )}
                </tr>
              </thead>

              <tbody>
                {rows.map((row) => {
                  const rowKey = getRowKey(row)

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
                        <td className="tnum px-4 py-2.5 text-right text-sub">{r.errors}</td>
                        <td className="tnum px-4 py-2.5 text-right text-sub">
                          {formatDuration(r.duration)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => void handleDeleteOrReset(row)}
                            className="rounded-md p-1.5 text-sub transition-colors hover:bg-error/15 hover:text-error"
                            aria-label="Delete test result"
                            title="Delete record"
                          >
                            <Trash2 size={13} />
                          </button>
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
                              onClick={() => void handleToggleFavorite(row)}
                              className={cn(
                                'rounded p-0.5 transition-colors',
                                g.score.isFavorite ? 'text-accent' : 'text-faint hover:text-sub'
                              )}
                              aria-label={`Toggle favorite for ${g.title}`}
                            >
                              <Star size={13} fill={g.score.isFavorite ? 'currentColor' : 'none'} />
                            </button>
                            <span className="font-medium text-text">{g.title}</span>
                            <span className="text-[10px] text-faint">· {g.category}</span>
                          </div>
                        </td>
                        <td className="tnum px-4 py-2.5 text-right font-semibold text-accent">
                          {g.score.bestScore.toLocaleString()}
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-sub">{g.score.bestWpm}</td>
                        <td className="tnum px-4 py-2.5 text-right text-sub">
                          {g.score.bestCombo}×
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-sub">{g.score.plays}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          <button
                            type="button"
                            disabled={g.score.plays === 0 && g.score.bestScore === 0}
                            onClick={() => void handleDeleteOrReset(row)}
                            className="rounded-md p-1.5 text-sub transition-colors hover:bg-error/15 hover:text-error disabled:opacity-30"
                            aria-label={`Reset ${g.title} score`}
                            title="Reset game score"
                          >
                            <RotateCcw size={13} />
                          </button>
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
                            · target {def.targetWpm} wpm
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={cn(
                              'text-[11px] font-medium',
                              lv.completed_at ? 'text-accent' : 'text-faint'
                            )}
                          >
                            {lv.completed_at ? 'Cleared' : 'Pending'}
                          </span>
                        </td>
                        <td className="tnum px-4 py-2.5 text-right font-semibold text-text">
                          {Math.round(lv.best_wpm)}
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-sub">
                          {lv.best_accuracy.toFixed(1)}%
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-sub">{lv.attempts}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          <button
                            type="button"
                            disabled={lv.attempts === 0 && !lv.completed_at}
                            onClick={() => void handleDeleteOrReset(row)}
                            className="rounded-md p-1.5 text-sub transition-colors hover:bg-error/15 hover:text-error disabled:opacity-30"
                            aria-label={`Reset level ${lv.level}`}
                            title="Reset level progress"
                          >
                            <RotateCcw size={13} />
                          </button>
                        </td>
                      </tr>
                    )
                  }

                  if (row.kind === 'words') {
                    const w = row.data
                    const isEditing = editingKey === rowKey
                    return (
                      <tr
                        key={rowKey}
                        className="border-b border-line/30 transition-colors last:border-0 hover:bg-elevated/35"
                      >
                        <td className="px-4 py-2.5 font-mono font-medium text-text">
                          {isEditing ? (
                            <input
                              type="text"
                              value={draftWord}
                              onChange={(e) => setDraftWord(e.target.value)}
                              onKeyDown={(e) => handleWordKeyDown(e, row)}
                              className={cn(inputCls, 'w-44 font-mono')}
                              aria-label="Practice word"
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
                              value={draftMisses}
                              onChange={(e) => setDraftMisses(e.target.value)}
                              onKeyDown={(e) => handleWordKeyDown(e, row)}
                              className={cn(inputCls, 'ml-auto w-16 text-right')}
                              aria-label="Miss count"
                            />
                          ) : (
                            w.misses
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-sub">
                          {timeAgo(w.last_missed_at)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void saveEditWord(row)}
                                className="rounded-md bg-accent-soft p-1.5 text-accent transition-colors hover:bg-accent hover:text-bg"
                                aria-label="Save word"
                                title="Save (Enter)"
                              >
                                <Check size={13} />
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={cancelEdit}
                                className="rounded-md p-1.5 text-sub transition-colors hover:bg-elevated hover:text-text"
                                aria-label="Cancel edit"
                                title="Cancel (Esc)"
                              >
                                <X size={13} />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => startEditWord(row)}
                                className="rounded-md p-1.5 text-sub transition-colors hover:bg-elevated hover:text-accent"
                                aria-label={`Edit ${w.word}`}
                                title="Edit word"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteOrReset(row)}
                                className="rounded-md p-1.5 text-sub transition-colors hover:bg-error/15 hover:text-error"
                                aria-label={`Delete ${w.word}`}
                                title="Delete word"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          )}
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
                        {k.hits.toLocaleString()}
                      </td>
                      <td className="tnum px-4 py-2.5 text-right text-error">
                        {k.misses.toLocaleString()}
                      </td>
                      <td className="tnum px-4 py-2.5 text-right font-semibold text-accent">
                        {k.accuracy.toFixed(1)}%
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDeleteOrReset(row)}
                          className="rounded-md p-1.5 text-sub transition-colors hover:bg-error/15 hover:text-error"
                          aria-label={`Clear key ${k.key} stats`}
                          title="Reset key telemetry"
                        >
                          <Trash2 size={13} />
                        </button>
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
                  : 'Complete a typing session or game run to record verified stats.'}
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
