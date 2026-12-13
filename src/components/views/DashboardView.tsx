import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  ArrowRight,
  Clock3,
  Crosshair,
  Flame,
  Gauge,
  Sparkles,
  Trash2
} from 'lucide-react'
import {
  clearKeyStats,
  clearMissedWords,
  getHistory,
  getKeyStats,
  getMissedWords,
  getStats
} from '../../lib/api'
import type { HistoryStats, KeyStatRecord, MissedWordRecord, TestResult } from '../../types'
import { formatDuration, timeAgo } from '../../lib/utils'
import KeyboardHeatmap from '../dashboard/KeyboardHeatmap'

interface DashboardViewProps {
  onStart: () => void
  onPracticeWeakKeys: (keys: string[]) => void
  onPracticeMissedWords?: (words: string[]) => void
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) {
    return (
      <div className="mt-5 flex h-20 items-center justify-center rounded-xl bg-bg/25 text-[11px] text-faint">
        Your speed curve appears after a few tests.
      </div>
    )
  }

  const width = 620
  const height = 150
  const pad = 10
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = Math.max(1, max - min)
  const points = values
    .map((value, index) => {
      const x = pad + (index / (values.length - 1)) * (width - pad * 2)
      const y = height - pad - ((value - min) / span) * (height - pad * 2)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  const area = `${pad},${height - pad} ${points} ${width - pad},${height - pad}`

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="mt-5 h-24 w-full sm:h-28"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="dashboard-spark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--c-accent)" stopOpacity="0.3" />
          <stop offset="1" stopColor="var(--c-accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill="url(#dashboard-spark)" />
      <polyline
        points={points}
        fill="none"
        stroke="var(--c-accent)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

function Metric({
  icon,
  label,
  value,
  hint
}: {
  icon: React.ReactNode
  label: string
  value: string
  hint?: string
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 text-accent/80">{icon}</span>
      <div className="min-w-0">
        <div className="tnum text-lg font-semibold leading-none text-text">{value}</div>
        <div className="mt-1 text-[10px] font-medium uppercase tracking-[0.16em] text-faint">
          {label}
        </div>
        {hint && <div className="mt-1 truncate text-[10px] text-sub/70">{hint}</div>}
      </div>
    </div>
  )
}

export default function DashboardView({
  onStart,
  onPracticeWeakKeys,
  onPracticeMissedWords
}: DashboardViewProps) {
  const [stats, setStats] = useState<HistoryStats | null>(null)
  const [results, setResults] = useState<TestResult[]>([])
  const [keyStats, setKeyStats] = useState<KeyStatRecord[]>([])
  const [missedWords, setMissedWords] = useState<MissedWordRecord[]>([])

  useEffect(() => {
    let cancelled = false
    Promise.all([getStats(), getHistory(30), getKeyStats(), getMissedWords(14)])
      .then(([nextStats, nextResults, nextKeyStats, nextMissedWords]) => {
        if (cancelled) return
        setStats(nextStats)
        setResults(nextResults)
        setKeyStats(nextKeyStats)
        setMissedWords(nextMissedWords)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  const handleResetKeyStats = async () => {
    if (!window.confirm('Clear your recorded keyboard accuracy heatmap?')) return
    await clearKeyStats()
    setKeyStats([])
  }

  const handleClearMissedWords = async () => {
    if (!window.confirm('Clear your saved trouble words list?')) return
    await clearMissedWords()
    setMissedWords([])
  }

  const recent = useMemo(() => [...results].reverse(), [results])
  const spark = useMemo(() => recent.slice(-18).map((result) => result.wpm), [recent])
  const latest = recent[recent.length - 1]
  const trend = recent.length > 1 ? Math.round(recent[recent.length - 1].wpm - recent[0].wpm) : null

  return (
    <div className="mx-auto w-full max-w-[1160px]">
      <div className="fade-up flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
            performance
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text sm:text-3xl">
            Your typing, in motion.
          </h1>
          <p className="mt-1.5 max-w-md text-sm text-sub">
            Speed is a byproduct of calm, deliberate repetition. Here is the shape of yours.
          </p>
        </div>
        <button type="button" className="btn btn-accent" onClick={onStart}>
          Start typing <ArrowRight size={15} />
        </button>
      </div>

      <div className="mt-7 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <section className="relative overflow-hidden rounded-2xl border border-line/50 bg-surface/75 p-6">
          <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-accent/10 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-faint">
                best speed
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="tnum text-5xl font-bold leading-none text-accent sm:text-7xl">
                  {stats ? Math.round(stats.best_wpm) : '—'}
                </span>
                <span className="text-sm text-sub">wpm</span>
              </div>
              {trend !== null && (
                <p className="mt-2 text-[11px] text-sub">
                  {trend >= 0 ? '+' : ''}
                  {trend} wpm across your recent runs
                </p>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <div className="rounded-xl border border-accent/25 bg-accent-soft/60 px-3 py-2 text-right">
                <div className="flex items-center justify-end gap-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-accent">
                  <Flame size={11} /> streak
                </div>
                <div className="tnum mt-1 text-xl font-semibold text-text">
                  {stats ? `${stats.current_streak}d` : '—'}
                </div>
                <div className="tnum text-[9px] text-sub">
                  best {stats ? `${stats.longest_streak}d` : '0d'}
                </div>
              </div>
              <div className="rounded-xl bg-bg/30 px-3 py-2 text-right">
                <div className="text-[9px] font-medium uppercase tracking-[0.18em] text-faint">
                  average
                </div>
                <div className="tnum mt-1 text-xl font-semibold text-text">
                  {stats ? Math.round(stats.avg_wpm) : '—'}
                </div>
                <div className="tnum text-[9px] text-faint">
                  {stats ? `${stats.today_tests} today` : '0 today'}
                </div>
              </div>
            </div>
          </div>

          <Sparkline values={spark} />

          <div className="relative mt-5 grid grid-cols-2 gap-4 border-t border-line/30 pt-5 sm:grid-cols-5">
            <Metric
              icon={<Crosshair size={16} />}
              label="accuracy"
              value={stats ? `${stats.avg_accuracy.toFixed(1)}%` : '—'}
            />
            <Metric
              icon={<Activity size={16} />}
              label="consistency"
              value={
                stats && stats.avg_consistency > 0 ? `${stats.avg_consistency.toFixed(0)}%` : '—'
              }
            />
            <Metric
              icon={<Clock3 size={16} />}
              label="time typed"
              value={stats ? formatDuration(stats.total_seconds) : '—'}
            />
            <Metric
              icon={<Gauge size={16} />}
              label="tests"
              value={stats ? String(stats.total_tests) : '—'}
            />
            <Metric
              icon={<Sparkles size={16} />}
              label="words"
              value={stats ? String(stats.total_words) : '—'}
            />
          </div>
        </section>

        <section className="flex flex-col rounded-2xl border border-line/50 bg-surface/75 p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-text">Recent runs</h2>
              <p className="text-[11px] text-sub">
                {latest ? `Last run ${timeAgo(latest.created_at)}` : 'Nothing yet'}
              </p>
            </div>
            <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-accent">
              live
            </span>
          </div>

          <div className="mt-4 flex flex-1 flex-col gap-1.5">
            {results.slice(0, 7).map((result) => (
              <div
                key={result.id}
                className="group flex items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-bg/30"
              >
                <div className="flex items-center gap-3">
                  <span className="tnum w-8 text-right text-sm font-semibold text-accent">
                    {result.wpm}
                  </span>
                  <div>
                    <div className="text-[11px] font-medium text-text">
                      {result.mode}
                      {result.mode_limit ? ` · ${result.mode_limit}` : ''}
                    </div>
                    <div className="text-[10px] text-faint">{timeAgo(result.created_at)}</div>
                  </div>
                </div>
                <div className="tnum text-right text-[11px] text-sub">
                  <span>{result.accuracy.toFixed(0)}%</span>
                  {result.consistency && result.consistency > 0 ? (
                    <span className="ml-2 text-[10px] text-faint">
                      {result.consistency.toFixed(0)}% con
                    </span>
                  ) : null}
                </div>
              </div>
            ))}
            {!results.length && (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl bg-bg/20 py-10 text-center">
                <Sparkles size={18} className="text-faint" />
                <p className="text-[11px] text-sub">No runs recorded yet.</p>
                <button className="text-[11px] font-medium text-accent" onClick={onStart}>
                  Type your first test
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {missedWords.length > 0 && (
        <section className="fade-up mt-5 rounded-2xl border border-line/50 bg-surface/75 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-text">Most missed words</h2>
              <p className="text-[11px] text-sub">
                Words you stumble on most often across sessions—drill them directly.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {onPracticeMissedWords && (
                <button
                  type="button"
                  className="btn btn-accent !px-3.5 !py-1.5 !text-xs"
                  onClick={() => onPracticeMissedWords(missedWords.slice(0, 10).map((m) => m.word))}
                >
                  <Flame size={13} /> Drill trouble words
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost !px-2.5 !py-1.5 !text-xs text-sub hover:text-error"
                onClick={() => void handleClearMissedWords()}
                title="Clear saved missed words"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap gap-2">
            {missedWords.map((item) => (
              <span
                key={item.word}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line/60 bg-bg/40 px-2.5 py-1 font-mono text-xs text-text"
              >
                {item.word}
                <span className="tnum text-[10px] font-semibold text-error/85">×{item.misses}</span>
              </span>
            ))}
          </div>
        </section>
      )}

      <KeyboardHeatmap
        stats={keyStats}
        onPracticeWeakKeys={onPracticeWeakKeys}
        onReset={() => void handleResetKeyStats()}
      />
    </div>
  )
}
