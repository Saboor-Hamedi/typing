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
    <div className="flex flex-col gap-1.5">
      <span
        className={`tnum font-semibold leading-none ${
          big ? 'text-4xl' : 'text-2xl'
        } ${accent ? 'text-accent' : 'text-text'}`}
      >
        {value}
        {suffix && <span className="ml-1 text-sm font-normal text-sub">{suffix}</span>}
      </span>
      <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-faint">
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
    <div className="mt-9">
      <div className="grid grid-cols-2 items-end gap-x-8 gap-y-5 sm:grid-cols-4">
        {settings.liveWpm ? (
          <Stat label="wpm" value={engine.wpm} accent big />
        ) : (
          <Stat label="wpm" value="—" accent big />
        )}
        <Stat label="accuracy" value={engine.accuracy.toFixed(0)} suffix="%" />
        <Stat label={isTime ? 'time' : 'words'} value={progressValue} />
        <Stat label="errors" value={engine.errors} />
      </div>

      <div className="mt-6 h-[3px] w-full overflow-hidden rounded-full bg-line/40">
        <div
          className="h-full rounded-full bg-gradient-to-r from-accent/70 to-accent shadow-[0_0_12px_color-mix(in_srgb,var(--c-accent)_45%,transparent)] transition-[width] duration-150 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
