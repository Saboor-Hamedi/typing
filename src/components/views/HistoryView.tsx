import { useCallback, useEffect, useMemo, useState } from 'react'
import { Trash2, RotateCw, Inbox } from 'lucide-react'
import { clearHistory, deleteResult, getHistory, getStats } from '../../lib/api'
import type { HistoryStats, TestResult } from '../../types'
import { formatDuration, timeAgo } from '../../lib/utils'
import WpmChart from '../typing/WpmChart'

const emptyStats: HistoryStats = {
  total_tests: 0,
  avg_wpm: 0,
  best_wpm: 0,
  avg_accuracy: 0,
  total_seconds: 0,
  total_words: 0
}

export default function HistoryView() {
  const [results, setResults] = useState<TestResult[]>([])
  const [stats, setStats] = useState<HistoryStats>(emptyStats)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const [nextResults, nextStats] = await Promise.all([getHistory(200), getStats()])
      setResults(nextResults)
      setStats(nextStats)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const trend = useMemo(
    () =>
      [...results]
        .reverse()
        .map((result, index) => ({
          t: index + 1,
          wpm: result.wpm,
          raw: result.raw_wpm,
          errors: result.errors
        })),
    [results]
  )

  const handleDelete = async (id: number) => {
    await deleteResult(id)
    setResults((prev) => prev.filter((result) => result.id !== id))
    void getStats().then(setStats)
  }

  const handleClear = async () => {
    if (!window.confirm('Delete your entire test history? This cannot be undone.')) return
    await clearHistory()
    setResults([])
    setStats(emptyStats)
  }

  return (
    <div className="mx-auto w-full max-w-[1000px]">
      <div className="fade-up flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
            archive
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-text">History</h1>
          <p className="mt-1.5 text-sm text-sub">Every test, stored locally on your machine.</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn btn-ghost" onClick={() => void refresh()}>
            <RotateCw size={14} /> Refresh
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

      <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'tests', value: String(stats.total_tests) },
          { label: 'best wpm', value: String(Math.round(stats.best_wpm)) },
          { label: 'avg wpm', value: String(Math.round(stats.avg_wpm)) },
          { label: 'avg accuracy', value: `${stats.avg_accuracy.toFixed(1)}%` }
        ].map((item) => (
          <div key={item.label} className="rounded-xl bg-elevated/20 px-4 py-4">
            <div className="tnum text-2xl font-semibold text-text">{item.value}</div>
            <div className="mt-1 text-[10px] font-medium uppercase tracking-[0.16em] text-sub">
              {item.label}
            </div>
          </div>
        ))}
      </div>

      {trend.length > 1 && (
        <div className="fade-up mt-5 rounded-2xl bg-elevated/20 p-5">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-text">Speed over time</h2>
            <span className="text-[11px] text-sub">{formatDuration(stats.total_seconds)} typed</span>
          </div>
          <WpmChart samples={trend} showRaw xUnit="" height={150} />
        </div>
      )}

      <div className="fade-up mt-5 overflow-hidden rounded-2xl bg-elevated/15">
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
                    <td className="tnum px-4 py-3 text-right text-sub">{formatDuration(result.duration)}</td>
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
              <Inbox size={24} />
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
      </div>
    </div>
  )
}
