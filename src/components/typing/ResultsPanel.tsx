import { useEffect } from 'react'
import { ArrowRight, History, RotateCcw } from 'lucide-react'
import type { FinishedResult } from '../../types'
import { formatDuration } from '../../lib/utils'
import WpmChart from './WpmChart'

interface ResultsPanelProps {
  result: FinishedResult
  onRestart: () => void
  onHistory: () => void
}

function MiniStat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg bg-elevated/30 px-4 py-3">
      <div className="tnum text-lg font-semibold text-text">{value}</div>
      <div className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-sub">
        {label}
      </div>
      {hint && <div className="mt-1 text-[10px] text-faint">{hint}</div>}
    </div>
  )
}

export default function ResultsPanel({ result, onRestart, onHistory }: ResultsPanelProps) {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Enter') {
        event.preventDefault()
        onRestart()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onRestart])

  const modeLabel =
    result.mode === 'time'
      ? `time ${result.modeLimit}s`
      : result.mode === 'words'
        ? `${result.modeLimit} words`
        : 'quote'

  return (
    <div className="pop-in flex flex-col">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-sub">
            test complete
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="tnum text-6xl font-bold leading-none text-accent">{result.wpm}</span>
            <span className="text-sm text-sub">wpm</span>
          </div>
        </div>
        <div className="text-right text-[11px] text-sub">
          <div className="font-medium text-text">{modeLabel}</div>
          <div className="mt-0.5">{formatDuration(result.duration)}</div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <MiniStat label="accuracy" value={`${result.accuracy.toFixed(1)}%`} />
        <MiniStat label="raw" value={`${result.rawWpm} wpm`} />
        <MiniStat label="errors" value={String(result.errors)} />
        <MiniStat
          label="characters"
          value={`${result.correctChars}/${result.incorrectChars}`}
          hint="correct / wrong"
        />
      </div>

      <div className="mt-5 rounded-lg bg-elevated/20 p-3">
        <WpmChart samples={result.samples} showRaw />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <span className="text-[11px] text-faint">
          press <kbd className="rounded border border-line px-1.5 py-0.5 text-sub">enter</kbd> for a
          new test
        </span>
        <div className="flex items-center gap-2">
          <button className="btn btn-ghost" onClick={onHistory}>
            <History size={15} /> History
          </button>
          <button className="btn btn-ghost" onClick={onRestart}>
            <RotateCcw size={15} /> Repeat
          </button>
          <button className="btn btn-accent" onClick={onRestart}>
            Next test <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  )
}
