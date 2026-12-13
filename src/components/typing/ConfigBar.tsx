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

  const itemClass = (active: boolean) =>
    cn(
      'cursor-pointer rounded-md border-0 bg-transparent px-2 py-1 text-[11px] font-medium tracking-[0.01em] shadow-none transition-colors duration-150 whitespace-nowrap',
      active ? 'font-semibold text-accent' : 'text-sub/75 hover:text-text'
    )

  return (
    <div
      className={cn(
        'flex max-w-full flex-wrap items-center justify-center gap-x-3.5 gap-y-1 border-0 bg-transparent px-1 py-0.5 shadow-none transition-opacity duration-200 md:flex-nowrap',
        dim ? 'pointer-events-none opacity-0' : 'opacity-100'
      )}
    >
      {/* Mode */}
      <div className="flex shrink-0 items-center gap-0.5">
        {MODES.map((mode) => (
          <button
            key={mode.id}
            type="button"
            className={itemClass(settings.mode === mode.id)}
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

      <span className="h-3 w-px shrink-0 bg-line/45" />

      {/* Limit or quote length */}
      {settings.mode !== 'quote' ? (
        <div className="flex shrink-0 items-center gap-0.5">
          {settings.mode === 'time'
            ? TIME_LIMITS.map((limit) => (
                <button
                  key={limit}
                  type="button"
                  className={cn('tnum', itemClass(settings.timeLimit === limit))}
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
                  className={cn('tnum', itemClass(settings.wordLimit === limit))}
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
      ) : (
        <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Quote length">
          {QUOTE_LENGTHS.map((length) => (
            <button
              key={length.id}
              type="button"
              className={itemClass(settings.quoteLength === length.id)}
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
      )}

      <span className="h-3 w-px shrink-0 bg-line/45" />

      {/* Difficulty */}
      <div className="flex shrink-0 items-center gap-0.5">
        {DIFFICULTIES.map((diff) => (
          <button
            key={diff.id}
            type="button"
            className={itemClass(settings.difficulty === diff.id)}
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

      {/* Modifiers */}
      {settings.mode !== 'quote' && (
        <>
          <span className="h-3 w-px shrink-0 bg-line/45" />
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              className={itemClass(settings.punctuation)}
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
              className={itemClass(settings.numbers)}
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
        className="hidden h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-sub/70 shadow-none transition-colors hover:text-text md:inline-flex"
        onClick={(event) => {
          onRestart()
          event.currentTarget.blur()
        }}
        title="Restart test (Tab)"
        aria-label="Restart test"
      >
        <RotateCcw size={13} />
      </button>
    </div>
  )
}
