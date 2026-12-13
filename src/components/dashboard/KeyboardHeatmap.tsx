import { useMemo } from 'react'
import { Crosshair, RotateCcw } from 'lucide-react'
import type { KeyStatRecord } from '../../types'
import VirtualKeyboard from '../typing/VirtualKeyboard'

interface KeyboardHeatmapProps {
  stats: KeyStatRecord[]
  onPracticeWeakKeys: (keys: string[]) => void
  onReset: () => void
}

/** Map a tracked character to its KeyboardEvent.code. */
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

export default function KeyboardHeatmap({
  stats,
  onPracticeWeakKeys,
  onReset
}: KeyboardHeatmapProps) {
  // The backend tracks letters, digits and punctuation. The old grid dropped
  // everything that was not a-z, so most of the recorded data was never shown.
  const heat = useMemo(() => {
    const map = new Map<string, number>()
    for (const stat of stats) {
      const code = charToCode(stat.key.toLowerCase())
      if (!code) continue
      if (stat.hits + stat.misses < 2) continue
      map.set(code, stat.accuracy)
    }
    return map
  }, [stats])

  const weakKeys = useMemo(
    () =>
      stats
        .filter((s) => /^[a-z]$/.test(s.key) && s.misses > 0)
        .sort((a, b) => a.accuracy - b.accuracy || b.misses - a.misses)
        .slice(0, 6),
    [stats]
  )

  const tracked = heat.size

  return (
    <section className="mt-5 rounded-2xl border border-line/50 bg-surface/75 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
            key accuracy
          </p>
          <h2 className="mt-1 text-base font-semibold text-text">Keyboard heatmap</h2>
          <p className="mt-0.5 text-[11px] text-sub">
            {tracked
              ? `${tracked} keys tracked. Warmer means more accurate.`
              : 'Finish a typing test to build your per-key heatmap.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tracked > 0 && (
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

      <div className="mt-5">
        <VirtualKeyboard heat={heat} />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line/40 pt-3.5 text-[10px]">
        <span className="uppercase tracking-[0.14em] text-faint">
          {weakKeys.length > 0
            ? `weakest: ${weakKeys.map((k) => k.key.toUpperCase()).join(' · ')}`
            : 'no weak keys detected yet'}
        </span>
        <div className="flex items-center gap-3 text-[9px] uppercase tracking-[0.12em] text-faint">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-elevated ring-1 ring-line" /> no data
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-accent/40" /> low
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-accent" /> high
          </span>
        </div>
      </div>
    </section>
  )
}
