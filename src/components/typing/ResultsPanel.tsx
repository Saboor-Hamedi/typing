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
    <div className="rounded-xl border border-line/50 bg-elevated/30 px-3 py-2.5 sm:px-4 sm:py-3.5">
      <div className="tnum text-lg font-semibold text-text sm:text-xl">{value}</div>
      <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-sub sm:mt-1 sm:text-[10px]">
        {label}
      </div>
      {hint && <div className="mt-0.5 hidden text-[10px] text-faint sm:block">{hint}</div>}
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
      ? `time · ${result.modeLimit}s`
      : result.mode === 'words'
        ? `words · ${result.modeLimit}`
        : 'quote'

  return (
    <div className="pop-in mx-auto flex w-full max-w-[960px] flex-col rounded-2xl border border-line/60 bg-surface/75 p-3.5 sm:p-6 lg:p-7">
      <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-accent sm:text-[10px]">
            test complete
          </p>
          <div className="mt-1 flex items-baseline gap-2 sm:mt-1.5 sm:gap-2.5">
            <span className="tnum text-4xl font-bold leading-none text-accent sm:text-5xl lg:text-6xl">
              {result.wpm}
            </span>
            <span className="text-xs font-medium text-sub sm:text-sm">wpm</span>
          </div>
        </div>
        <div className="rounded-xl border border-line/50 bg-elevated/30 px-3 py-1.5 text-right text-[10px] text-sub sm:px-3.5 sm:py-2 sm:text-[11px]">
          <div className="font-semibold capitalize text-text">{modeLabel}</div>
          <div className="tnum mt-0.5 text-faint">{formatDuration(result.duration)}</div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-6 sm:grid-cols-4 sm:gap-3">
        <MiniStat label="accuracy" value={`${result.accuracy.toFixed(1)}%`} />
        <MiniStat label="raw" value={`${result.rawWpm} wpm`} />
        <MiniStat label="errors" value={String(result.errors)} />
        <MiniStat
          label="characters"
          value={`${result.correctChars}/${result.incorrectChars}`}
          hint="correct / wrong"
        />
      </div>

      <div className="mt-3 rounded-xl border border-line/50 bg-bg/35 p-2.5 sm:mt-5 sm:p-4">
        <WpmChart samples={result.samples} showRaw />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 sm:mt-6 sm:gap-3">
        <span className="hidden text-[11px] text-faint sm:inline">
          press{' '}
          <kbd className="rounded border border-line bg-elevated/50 px-1.5 py-0.5 text-sub">
            enter
          </kbd>{' '}
          for a new test
        </span>
        <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto sm:items-center">
          <button
            type="button"
            className="btn btn-ghost justify-center px-2 text-[11px] sm:px-4 sm:text-sm"
            onClick={onHistory}
          >
            <History size={15} /> History
          </button>
          <button
            type="button"
            className="btn btn-ghost justify-center px-2 text-[11px] sm:px-4 sm:text-sm"
            onClick={onRestart}
          >
            <RotateCcw size={15} /> Repeat
          </button>
          <button
            type="button"
            className="btn btn-accent justify-center whitespace-nowrap px-2 text-[11px] sm:px-4 sm:text-sm"
            onClick={onRestart}
          >
            Next test <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  )
}