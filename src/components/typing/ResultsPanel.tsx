import { useEffect } from 'react'
import { ArrowRight, Crosshair, Flame, History, RotateCcw, Trophy } from 'lucide-react'
import type { FinishedResult } from '../../types'
import { formatDuration } from '../../lib/utils'
import WpmChart from './WpmChart'

interface ResultsPanelProps {
  result: FinishedResult
  onRestart: () => void
  onRepeat: () => void
  onHistory: () => void
  onDrillMissedWords?: (words: string[]) => void
}

function MiniStat({
  label,
  value,
  hint,
  accent
}: {
  label: string
  value: string
  hint?: string
  accent?: boolean
}) {
  return (
    <div className="rounded-xl border border-line/60 bg-elevated/45 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:px-3.5 sm:py-3">
      <div
        className={`tnum text-lg font-semibold sm:text-xl ${accent ? 'text-accent' : 'text-text'}`}
      >
        {value}
      </div>
      <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-sub sm:mt-1 sm:text-[10px]">
        {label}
      </div>
      {hint && <div className="mt-0.5 hidden text-[10px] text-faint sm:block">{hint}</div>}
    </div>
  )
}

export default function ResultsPanel({
  result,
  onRestart,
  onRepeat,
  onHistory,
  onDrillMissedWords
}: ResultsPanelProps) {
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

  const hasMissedWords = result.missedWords.length > 0
  const hasMissedKeys = result.missedKeys.length > 0

  return (
    <div className="island-bar pop-in mx-auto flex w-full max-w-[960px] flex-col rounded-2xl p-4 sm:p-6 lg:p-7">
      <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-accent sm:text-[10px]">
              test complete
            </p>
            {result.isPersonalBest && (
              <span className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-accent">
                <Trophy size={10} /> New Personal Best
              </span>
            )}
          </div>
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

      <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-5 sm:grid-cols-5 sm:gap-2.5">
        <MiniStat label="accuracy" value={`${result.accuracy.toFixed(1)}%`} />
        <MiniStat
          label="consistency"
          value={`${result.consistency.toFixed(0)}%`}
          hint="pace steadiness"
          accent={result.consistency >= 85}
        />
        <MiniStat label="raw" value={`${result.rawWpm} wpm`} />
        <MiniStat
          label="best combo"
          value={`${result.maxStreak}x`}
          hint="clean streak"
          accent={result.maxStreak >= 35}
        />
        <MiniStat
          label="errors"
          value={String(result.errors)}
          hint={`${result.correctChars}/${result.incorrectChars} chars`}
        />
      </div>

      <div className="mt-3 rounded-xl border border-line/50 bg-bg/35 p-2.5 sm:mt-4 sm:p-4">
        <WpmChart samples={result.samples} showRaw />
      </div>

      {(hasMissedWords || hasMissedKeys) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line/50 bg-elevated/25 px-3.5 py-2.5 sm:mt-4 sm:px-4 sm:py-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-sub">
              <Crosshair size={12} className="text-accent" />
              Needs practice
            </span>

            {hasMissedWords && (
              <div className="flex flex-wrap items-center gap-1.5">
                {result.missedWords.slice(0, 7).map((word) => (
                  <span
                    key={word}
                    className="rounded-md border border-error/30 bg-error/10 px-2 py-0.5 font-mono text-[11px] font-medium text-text"
                  >
                    {word}
                  </span>
                ))}
                {result.missedWords.length > 7 && (
                  <span className="text-[10px] text-faint">
                    +{result.missedWords.length - 7} more
                  </span>
                )}
              </div>
            )}

            {hasMissedKeys && (
              <div className="flex flex-wrap items-center gap-1 border-l border-line/50 pl-2">
                <span className="text-[10px] text-faint">keys:</span>
                {result.missedKeys.slice(0, 5).map((entry) => (
                  <kbd
                    key={entry.key}
                    className="rounded border border-accent/35 bg-accent-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-accent"
                  >
                    {entry.key}
                  </kbd>
                ))}
              </div>
            )}
          </div>

          {hasMissedWords && onDrillMissedWords && (
            <button
              type="button"
              onClick={() => onDrillMissedWords(result.missedWords)}
              className="btn btn-accent shrink-0 !px-3 !py-1.5 !text-xs"
            >
              <Flame size={13} /> Drill missed words
            </button>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 sm:mt-5 sm:gap-3">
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
            onClick={onRepeat}
            data-tip="Repeat the exact same words"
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
