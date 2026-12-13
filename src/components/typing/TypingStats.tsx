import type { TypingEngine } from '../../hooks/useTypingEngine'
import { useSettings } from '../../context/SettingsContext'
import { formatTime } from '../../lib/utils'

function Stat({
  label,
  value,
  accent,
  suffix,
  big
}: {
  label: string
  value: string | number
  accent?: boolean
  suffix?: string
  big?: boolean
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 text-center">
      <span
        className={`tnum font-semibold leading-none ${
          big ? 'text-base sm:text-xl' : 'text-sm sm:text-base'
        } ${accent ? 'text-accent' : 'text-text'}`}
      >
        {value}
        {suffix && (
          <span className="ml-0.5 text-[9px] font-normal text-sub sm:text-[11px]">{suffix}</span>
        )}
      </span>
      <span className="text-[8px] font-medium uppercase tracking-[0.16em] text-faint sm:text-[9px] sm:tracking-[0.18em]">
        {label}
      </span>
    </div>
  )
}

export default function TypingStats({ engine }: { engine: TypingEngine }) {
  const { settings } = useSettings()
  const isTime = engine.mode === 'time'
  const progressValue = isTime
    ? formatTime(engine.timeLeft)
    : `${engine.progress.done}/${engine.progress.total}`
  const ratio = isTime
    ? engine.elapsed / Math.max(1, engine.timeLimit)
    : engine.progress.done / Math.max(1, engine.progress.total)
  const pct = Math.min(100, Math.max(0, ratio * 100))

  return (
    <div className="typing-stats mt-3.5 flex flex-col items-center sm:mt-4">
      <div className="mx-auto flex w-fit items-end justify-center gap-6 sm:gap-9">
        {settings.liveWpm ? (
          <Stat label="wpm" value={engine.wpm} accent big />
        ) : (
          <Stat label="wpm" value="—" accent big />
        )}
        <Stat label="accuracy" value={engine.accuracy.toFixed(0)} suffix="%" />
        <Stat label={isTime ? 'time' : 'words'} value={progressValue} />
        <Stat label="errors" value={engine.errors} />
      </div>

      <div className="typing-progress mx-auto mt-2.5 h-[2.5px] w-full max-w-md overflow-hidden rounded-full bg-line/40 sm:mt-3">
        <div
          className="h-full rounded-full bg-gradient-to-r from-accent/70 to-accent shadow-[0_0_12px_color-mix(in_srgb,var(--c-accent)_45%,transparent)] transition-[width] duration-150 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}