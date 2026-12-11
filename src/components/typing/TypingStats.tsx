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
  const isTime = settings.mode === 'time'
  const progressValue = isTime
    ? formatTime(engine.timeLeft)
    : `${engine.progress.done}/${engine.progress.total}`
  const ratio = isTime
    ? engine.elapsed / Math.max(1, settings.timeLimit)
    : engine.progress.done / Math.max(1, engine.progress.total)

  return (
    <div className="mt-10">
      <div className="flex flex-wrap items-end gap-x-10 gap-y-5">
        {settings.liveWpm ? (
          <Stat label="wpm" value={engine.wpm} accent big />
        ) : (
          <Stat label="wpm" value="—" accent big />
        )}
        <Stat label="accuracy" value={engine.accuracy.toFixed(0)} suffix="%" />
        <Stat label={isTime ? 'time' : 'words'} value={progressValue} />
        <Stat label="errors" value={engine.errors} />
      </div>

      <div className="mt-6 h-[2px] w-full overflow-hidden rounded-full bg-line/40">
        <div
          className="h-full rounded-full bg-accent/80 transition-[width] duration-200 ease-out"
          style={{ width: `${Math.min(1, Math.max(0, ratio)) * 100}%` }}
        />
      </div>
    </div>
  )
}
