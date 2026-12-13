import type { TypingEngine } from '../../hooks/useTypingEngine'
import { useSettings } from '../../context/SettingsContext'
import { formatTime } from '../../lib/utils'

function Stat({
  label,
  value,
  accent,
  suffix,
  big,
  glow
}: {
  label: string
  value: string | number
  accent?: boolean
  suffix?: string
  big?: boolean
  glow?: boolean
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 text-center">
      <span
        className={`tnum font-semibold leading-none transition-colors duration-200 ${
          big ? 'text-base sm:text-xl' : 'text-sm sm:text-base'
        } ${accent ? 'text-accent' : 'text-text'} ${
          glow ? 'drop-shadow-[0_0_8px_color-mix(in_srgb,var(--c-accent)_55%,transparent)]' : ''
        }`}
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
  const inFlow = engine.flowLevel >= 1
  const comboLabel = engine.flowLevel >= 3 ? 'blazing' : engine.flowLevel >= 2 ? 'flow' : 'combo'

  return (
    <div className="typing-stats mt-3 flex flex-col items-center sm:mt-3.5">
      <div className="mx-auto flex w-fit items-end justify-center gap-5 sm:gap-8">
        {settings.liveWpm ? (
          <Stat label="wpm" value={engine.wpm} accent big glow={engine.flowLevel >= 2} />
        ) : (
          <Stat label="wpm" value="—" accent big />
        )}
        <Stat label="accuracy" value={engine.accuracy.toFixed(0)} suffix="%" />
        <Stat label={isTime ? 'time' : 'words'} value={progressValue} />
        <Stat label="errors" value={engine.errors} />
        {engine.streak >= 8 && (
          <Stat
            label={comboLabel}
            value={engine.streak}
            suffix="x"
            accent={inFlow}
            glow={engine.flowLevel >= 2}
          />
        )}
      </div>

      <div className="typing-progress mx-auto mt-2.5 h-[2.5px] w-full max-w-md overflow-hidden rounded-full bg-line/40 sm:mt-3">
        <div
          className={`h-full rounded-full bg-gradient-to-r from-accent/70 to-accent transition-[width] duration-150 ease-out ${
            engine.flowLevel >= 2
              ? 'shadow-[0_0_16px_color-mix(in_srgb,var(--c-accent)_75%,transparent)]'
              : 'shadow-[0_0_12px_color-mix(in_srgb,var(--c-accent)_45%,transparent)]'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}