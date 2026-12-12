import { useMemo } from 'react'
import { Crosshair, RotateCcw } from 'lucide-react'
import type { KeyStatRecord } from '../../types'
import { cn } from '../../lib/utils'

const KEY_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm']
]

interface KeyboardHeatmapProps {
  stats: KeyStatRecord[]
  onPracticeWeakKeys: (keys: string[]) => void
  onReset: () => void
}

function keyTone(stat?: KeyStatRecord): string {
  if (!stat || stat.hits + stat.misses < 2) {
    return 'border-line/50 bg-elevated/25 text-faint'
  }
  if (stat.accuracy < 85) {
    return 'border-error/55 bg-error/15 text-error'
  }
  if (stat.accuracy < 94) {
    return 'border-warn/50 bg-warn-soft text-warn'
  }
  return 'border-accent/35 bg-accent-soft text-accent'
}

export default function KeyboardHeatmap({
  stats,
  onPracticeWeakKeys,
  onReset
}: KeyboardHeatmapProps) {
  const byKey = useMemo(() => new Map(stats.map((s) => [s.key.toLowerCase(), s])), [stats])

  const weakKeys = useMemo(
    () =>
      stats
        .filter((s) => /^[a-z]$/.test(s.key) && s.misses > 0)
        .sort((a, b) => a.accuracy - b.accuracy || b.misses - a.misses)
        .slice(0, 6),
    [stats]
  )

  const hasData = stats.length > 0

  return (
    <section className="mt-5 rounded-2xl border border-line/50 bg-surface/75 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
            key accuracy
          </p>
          <h2 className="mt-1 text-base font-semibold text-text">Keyboard heatmap</h2>
          <p className="mt-0.5 text-[11px] text-sub">
            {hasData
              ? 'Hover any key to inspect hit rate, or drill your weakest keys in one click.'
              : 'Finish a typing test to build your per-key accuracy heatmap.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasData && (
            <button
              type="button"
              onClick={onReset}
              className="btn btn-ghost !px-3 !py-1.5 !text-[11px]"
              title="Reset key accuracy history"
            >
              <RotateCcw size={13} /> Reset
            </button>
          )}
          <button
            type="button"
            disabled={weakKeys.length === 0}
            onClick={() => onPracticeWeakKeys(weakKeys.map((k) => k.key))}
            className="btn btn-accent !px-3.5 !py-1.5 !text-[11px] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Crosshair size={13} /> Practice weak keys
          </button>
        </div>
      </div>

      <div className="mt-5 flex flex-col items-center gap-1.5 overflow-x-auto pb-1">
        {KEY_ROWS.map((row, rowIndex) => (
          <div
            key={rowIndex}
            className={cn(
              'flex items-center justify-center gap-1.5',
              rowIndex === 1 && 'pl-3 sm:pl-5',
              rowIndex === 2 && 'pl-6 sm:pl-10'
            )}
          >
            {row.map((letter) => {
              const stat = byKey.get(letter)
              const total = stat ? stat.hits + stat.misses : 0
              const tooltip = stat
                ? `${letter.toUpperCase()}: ${stat.accuracy.toFixed(1)}% accuracy (${stat.hits} hits, ${stat.misses} misses)`
                : `${letter.toUpperCase()}: no samples yet`
              return (
                <div
                  key={letter}
                  title={tooltip}
                  className={cn(
                    'flex h-11 w-9 flex-col items-center justify-center rounded-lg border font-mono transition-colors sm:h-12 sm:w-12',
                    keyTone(stat)
                  )}
                >
                  <span className="text-xs font-semibold uppercase leading-none sm:text-sm">
                    {letter}
                  </span>
                  <span className="tnum mt-1 text-[8px] opacity-80 sm:text-[9px]">
                    {total >= 2 && stat ? `${Math.round(stat.accuracy)}%` : '·'}
                  </span>
                </div>
              )
            })}
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line/40 pt-3.5 text-[10px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="uppercase tracking-[0.14em] text-faint">Weakest:</span>
          {weakKeys.length > 0 ? (
            weakKeys.map((item) => (
              <span
                key={item.key}
                className="tnum inline-flex items-center gap-1.5 rounded-full border border-error/35 bg-error/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-error"
              >
                <span className="uppercase">{item.key}</span>
                <span className="opacity-80">{Math.round(item.accuracy)}%</span>
              </span>
            ))
          ) : (
            <span className="text-sub">No weak keys detected yet</span>
          )}
        </div>

        <div className="flex items-center gap-3 text-[9px] uppercase tracking-[0.12em] text-faint">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-accent" /> ≥94%
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-warn" /> 85–93%
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-error" /> &lt;85%
          </span>
        </div>
      </div>
    </section>
  )
}
