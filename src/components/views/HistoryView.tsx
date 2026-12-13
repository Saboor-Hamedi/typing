import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, Inbox, Loader2, RotateCw, Trash2 } from 'lucide-react'
import { useGlobalErrors } from '../../context/ErrorContext'
import { clearHistory, deleteResult, getHistoryPage, getStats } from '../../lib/api'
import type { HistoryStats, TestResult } from '../../types'
import { formatDuration, timeAgo } from '../../lib/utils'
import WpmChart from '../typing/WpmChart'

const PAGE_SIZE = 50

const emptyStats: HistoryStats = {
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

function mergeResults(current: TestResult[], incoming: TestResult[]): TestResult[] {
  if (!incoming.length) return current
  const known = new Set(current.map((result) => result.id))
  return [...current, ...incoming.filter((result) => !known.has(result.id))]
}

export default function HistoryView() {
  const { reportWarning } = useGlobalErrors()
  const [results, setResults] = useState<TestResult[]>([])
  const [stats, setStats] = useState<HistoryStats>(emptyStats)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreFailed, setLoadMoreFailed] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const resultsRef = useRef(results)
  const hasMoreRef = useRef(hasMore)
  const loadingRef = useRef(true)
  const loadingMoreRef = useRef(false)
  const generationRef = useRef(0)
  const sentinelRef = useRef<HTMLDivElement>(null)

  resultsRef.current = results
  hasMoreRef.current = hasMore

  const refresh = useCallback(async () => {
    const generation = ++generationRef.current
    loadingRef.current = true
    loadingMoreRef.current = false
    setLoading(true)
    setLoadingMore(false)
    setLoadMoreFailed(false)
    setError(null)

    try {
      const [page, nextStats] = await Promise.all([getHistoryPage(null, PAGE_SIZE), getStats()])
      if (generation !== generationRef.current) return
      setResults(page.results)
      setHasMore(page.has_more)
      setStats(nextStats)
    } catch (cause) {
      if (generation !== generationRef.current) return
      const message = cause instanceof Error ? cause.message : 'Could not load history.'
      setError(message)
      reportWarning('History could not be loaded.', 'history', message)
    } finally {
      if (generation === generationRef.current) {
        loadingRef.current = false
        setLoading(false)
      }
    }
  }, [reportWarning])

  const loadMore = useCallback(async () => {
    if (loadingRef.current || loadingMoreRef.current || !hasMoreRef.current) return
    const cursor = resultsRef.current.at(-1)?.id
    if (cursor === undefined) {
      setHasMore(false)
      return
    }

    const generation = generationRef.current
    loadingMoreRef.current = true
    setLoadingMore(true)
    setLoadMoreFailed(false)
    setError(null)

    try {
      const page = await getHistoryPage(cursor, PAGE_SIZE)
      if (generation !== generationRef.current) return
      setResults((current) => mergeResults(current, page.results))
      setHasMore(page.has_more)
    } catch (cause) {
      if (generation !== generationRef.current) return
      const message = cause instanceof Error ? cause.message : 'Could not load more history.'
      setError(message)
      setLoadMoreFailed(true)
      reportWarning('More history could not be loaded.', 'history', message)
    } finally {
      if (generation === generationRef.current) {
        loadingMoreRef.current = false
        setLoadingMore(false)
      }
    }
  }, [reportWarning])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const node = sentinelRef.current
    if (!node || !hasMore || loading || loadMoreFailed) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadMore()
      },
      { rootMargin: '500px 0px' }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [hasMore, loading, loadMoreFailed, loadMore])

  useEffect(() => {
    if (!hasMore || loading || loadingMore || loadMoreFailed) return
    const node = sentinelRef.current
    if (!node) return
    if (node.getBoundingClientRect().top < window.innerHeight + 500) {
      void loadMore()
    }
  }, [results, hasMore, loading, loadingMore, loadMoreFailed, loadMore])

  const trend = useMemo(
    () =>
      [...results].reverse().map((result, index) => ({
        t: index + 1,
        wpm: result.wpm,
        raw: result.raw_wpm,
        errors: result.errors
      })),
    [results]
  )

  const handleDelete = async (id: number) => {
    try {
      await deleteResult(id)
      setResults((current) => current.filter((result) => result.id !== id))
      void getStats().then(setStats)
      if (resultsRef.current.length <= 1 && hasMoreRef.current) void loadMore()
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not delete result.'
      setError(message)
      reportWarning('History item could not be deleted.', 'history', message)
    }
  }

  const handleClear = async () => {
    if (!window.confirm('Delete your entire test history? This cannot be undone.')) return
    try {
      await clearHistory()
      generationRef.current += 1
      loadingRef.current = false
      loadingMoreRef.current = false
      setResults([])
      setStats(emptyStats)
      setHasMore(false)
      setLoadMoreFailed(false)
      setError(null)
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not clear history.'
      setError(message)
      reportWarning('History could not be cleared.', 'history', message)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1160px]">
      <div className="fade-up flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
            archive
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text sm:text-3xl">
            History
          </h1>
          <p className="mt-1.5 text-sm text-sub">Every test, stored locally on your machine.</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn btn-ghost" onClick={() => void refresh()} disabled={loading}>
            <RotateCw size={14} className={loading ? 'animate-spin' : undefined} /> Refresh
          </button>
          <button
            className="btn btn-ghost text-error hover:border-error/40"
            onClick={() => void handleClear()}
            disabled={!results.length}
          >
            <Trash2 size={14} /> Clear all
          </button>
        </div>
      </div>

      <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: 'tests', value: String(stats.total_tests) },
          { label: 'best wpm', value: String(Math.round(stats.best_wpm)) },
          { label: 'avg wpm', value: String(Math.round(stats.avg_wpm)) },
          { label: 'avg accuracy', value: `${stats.avg_accuracy.toFixed(1)}%` },
          {
            label: 'daily streak',
            value: `${stats.current_streak}d`,
            hint:
              stats.avg_consistency > 0 ? `${stats.avg_consistency.toFixed(0)}% avg con` : undefined
          }
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-line/50 bg-surface/75 px-4 py-4"
          >
            <div className="tnum text-2xl font-semibold text-text">{item.value}</div>
            <div className="mt-1 text-[10px] font-medium uppercase tracking-[0.16em] text-sub">
              {item.label}
            </div>
            {'hint' in item && item.hint && (
              <div className="mt-0.5 text-[10px] text-faint">{item.hint}</div>
            )}
          </div>
        ))}
      </div>

      {trend.length > 1 && (
        <div className="fade-up mt-5 rounded-2xl border border-line/50 bg-surface/75 p-5">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-text">Speed over time</h2>
            <span className="text-[11px] text-sub">
              {formatDuration(stats.total_seconds)} typed
            </span>
          </div>
          <WpmChart samples={trend} showRaw xUnit="" height={150} />
        </div>
      )}

      {error && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-xs text-error">
          <span className="flex items-center gap-2">
            <AlertCircle size={14} /> {error}
          </span>
          <button className="btn btn-ghost !border-error/30 !py-1.5" onClick={() => void refresh()}>
            Try again
          </button>
        </div>
      )}

      <div className="fade-up mt-5 overflow-hidden rounded-2xl border border-line/50 bg-surface/75">
        {results.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line/70 text-[10px] uppercase tracking-[0.14em] text-sub">
                  <th className="px-4 py-3 font-medium">when</th>
                  <th className="px-4 py-3 font-medium">mode</th>
                  <th className="px-4 py-3 text-right font-medium">wpm</th>
                  <th className="px-4 py-3 text-right font-medium">raw</th>
                  <th className="px-4 py-3 text-right font-medium">accuracy</th>
                  <th className="px-4 py-3 text-right font-medium">consistency</th>
                  <th className="px-4 py-3 text-right font-medium">time</th>
                  <th className="px-4 py-3 text-right font-medium">errors</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {results.map((result) => (
                  <tr
                    key={result.id}
                    className="group border-b border-line/30 transition-colors last:border-0 hover:bg-elevated/40"
                  >
                    <td className="px-4 py-3 text-sub">{timeAgo(result.created_at)}</td>
                    <td className="px-4 py-3 text-sub">
                      {result.mode}
                      {result.mode_limit ? ` ${result.mode_limit}` : ''}
                    </td>
                    <td className="tnum px-4 py-3 text-right font-semibold text-accent">
                      {result.wpm}
                    </td>
                    <td className="tnum px-4 py-3 text-right text-sub">{result.raw_wpm}</td>
                    <td className="tnum px-4 py-3 text-right text-sub">
                      {result.accuracy.toFixed(1)}%
                    </td>
                    <td className="tnum px-4 py-3 text-right text-sub">
                      {result.consistency && result.consistency > 0
                        ? `${result.consistency.toFixed(0)}%`
                        : '—'}
                    </td>
                    <td className="tnum px-4 py-3 text-right text-sub">
                      {formatDuration(result.duration)}
                    </td>
                    <td className="tnum px-4 py-3 text-right text-sub">{result.errors}</td>
                    <td className="px-3 py-3 text-right">
                      <button
                        className="rounded-md p-1.5 text-faint opacity-0 transition-all hover:bg-error/10 hover:text-error group-hover:opacity-100"
                        onClick={() => void handleDelete(result.id)}
                        aria-label="Delete result"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-elevated text-faint">
              {loading ? <Loader2 size={24} className="animate-spin" /> : <Inbox size={24} />}
            </div>
            <div>
              <p className="text-sm font-medium text-text">
                {loading ? 'Loading your history…' : 'No tests recorded yet'}
              </p>
              <p className="mt-1 text-xs text-sub">
                Finish a typing test and it will show up here.
              </p>
            </div>
          </div>
        )}

        <div
          ref={sentinelRef}
          className="flex min-h-14 items-center justify-center border-t border-line/30 px-4 py-3 text-[11px] text-faint"
          aria-live="polite"
        >
          {loadingMore ? (
            <span className="flex items-center gap-2">
              <Loader2 size={13} className="animate-spin" /> Loading more…
            </span>
          ) : loadMoreFailed ? (
            <button className="btn btn-ghost !py-1.5" onClick={() => void loadMore()}>
              Retry loading more
            </button>
          ) : hasMore ? (
            <button className="btn btn-ghost !py-1.5" onClick={() => void loadMore()}>
              Load more
            </button>
          ) : results.length ? (
            <span>End of history</span>
          ) : null}
        </div>
      </div>
    </div>
  )
}
