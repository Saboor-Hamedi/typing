import { RotateCcw } from 'lucide-react'
import { useSettings } from '../../context/SettingsContext'
import { cn } from '../../lib/utils'
import {
  TIME_LIMITS,
  WORD_LIMITS,
  type Difficulty,
  type Mode,
  type QuoteLength
} from '../../types'

interface ConfigBarProps {
  onRestart: () => void
  dim?: boolean
}

const MODES: { id: Mode; label: string }[] = [
  { id: 'time', label: 'time' },
  { id: 'words', label: 'words' },
  { id: 'quote', label: 'quote' }
]

const DIFFICULTIES: { id: Difficulty; label: string }[] = [
  { id: 'mixed', label: 'mixed' },
  { id: 'beginner', label: 'easy' },
  { id: 'intermediate', label: 'medium' },
  { id: 'advanced', label: 'hard' }
]

const QUOTE_LENGTHS: { id: QuoteLength; label: string }[] = [
  { id: 'short', label: 'short' },
  { id: 'long', label: 'long' }
]

export default function ConfigBar({ onRestart, dim }: ConfigBarProps) {
  const { settings, update } = useSettings()

  return (
    <div
      className={cn(
        'flex max-w-full flex-col items-center gap-1.5 transition-opacity duration-200 md:flex-row md:flex-nowrap md:gap-2',
        'rounded-xl border border-line/50 bg-surface/65 px-2 py-1.5 backdrop-blur-sm md:px-2.5 md:py-1',
        dim ? 'pointer-events-none opacity-0' : 'opacity-100'
      )}
    >
      {/* Row 1 on compact screens: Mode + Limit/Quote length + Restart */}
      <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 md:flex-nowrap">
        <div className="seg shrink-0">
          {MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              className="pill !px-2 !py-0.5 !text-[10px] sm:!px-2.5 sm:!py-1 sm:!text-[11px]"
              data-active={settings.mode === mode.id}
              onClick={(event) => {
                update({ mode: mode.id })
                event.currentTarget.blur()
              }}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {settings.mode !== 'quote' && (
          <>
            <span className="h-3.5 w-px shrink-0 bg-line/70" />
            <div className="flex shrink-0 items-center gap-0.5">
              {settings.mode === 'time'
                ? TIME_LIMITS.map((limit) => (
                    <button
                      key={limit}
                      type="button"
                      className="pill tnum !px-2 !py-0.5 !text-[10px] sm:!px-2.5 sm:!py-1 sm:!text-[11px]"
                      data-active={settings.timeLimit === limit}
                      onClick={(event) => {
                        update({ timeLimit: limit })
                        event.currentTarget.blur()
                      }}
                    >
                      {limit}s
                    </button>
                  ))
                : WORD_LIMITS.map((limit) => (
                    <button
                      key={limit}
                      type="button"
                      className="pill tnum !px-2 !py-0.5 !text-[10px] sm:!px-2.5 sm:!py-1 sm:!text-[11px]"
                      data-active={settings.wordLimit === limit}
                      onClick={(event) => {
                        update({ wordLimit: limit })
                        event.currentTarget.blur()
                      }}
                    >
                      {limit}
                    </button>
                  ))}
            </div>
          </>
        )}

        {settings.mode === 'quote' && (
          <>
            <span className="h-3.5 w-px shrink-0 bg-line/70" />
            <div className="seg shrink-0" role="group" aria-label="Quote length">
              {QUOTE_LENGTHS.map((length) => (
                <button
                  key={length.id}
                  type="button"
                  className="pill !px-2 !py-0.5 !text-[10px] sm:!px-2.5 sm:!py-1 sm:!text-[11px]"
                  data-active={settings.quoteLength === length.id}
                  onClick={(event) => {
                    update({ quoteLength: length.id })
                    event.currentTarget.blur()
                  }}
                >
                  {length.label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <span className="hidden h-4 w-px shrink-0 bg-line md:block" />

      {/* Row 2 on compact screens: Difficulty + Modifiers + Restart */}
      <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 md:flex-nowrap">
        <div className="flex shrink-0 items-center gap-0.5">
          {DIFFICULTIES.map((diff) => (
            <button
              key={diff.id}
              type="button"
              className="pill !px-2 !py-0.5 !text-[10px] sm:!px-2.5 sm:!py-1 sm:!text-[11px]"
              data-active={settings.difficulty === diff.id}
              onClick={(event) => {
                update({ difficulty: diff.id })
                event.currentTarget.blur()
              }}
            >
              {diff.label}
            </button>
          ))}
        </div>

        {settings.mode !== 'quote' && (
          <>
            <span className="h-3.5 w-px shrink-0 bg-line/70" />
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                className="pill !px-2 !py-0.5 !text-[10px] sm:!px-2.5 sm:!py-1 sm:!text-[11px]"
                data-active={settings.punctuation}
                onClick={(event) => {
                  update({ punctuation: !settings.punctuation })
                  event.currentTarget.blur()
                }}
              >
                punctuation
              </button>
              <button
                type="button"
                className="pill !px-2 !py-0.5 !text-[10px] sm:!px-2.5 sm:!py-1 sm:!text-[11px]"
                data-active={settings.numbers}
                onClick={(event) => {
                  update({ numbers: !settings.numbers })
                  event.currentTarget.blur()
                }}
              >
                numbers
              </button>
            </div>
          </>
        )}

        <button
          type="button"
          className="icon-btn ml-0.5 hidden shrink-0 md:flex"
          onClick={(event) => {
            onRestart()
            event.currentTarget.blur()
          }}
          title="Restart test (Tab)"
          aria-label="Restart test"
        >
          <RotateCcw size={14} />
        </button>
      </div>
    </div>
  )
}
