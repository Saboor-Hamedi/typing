import { RotateCcw } from 'lucide-react'
import { useSettings } from '../../context/SettingsContext'
import { cn } from '../../lib/utils'
import { TIME_LIMITS, WORD_LIMITS, type Difficulty, type Mode } from '../../types'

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

export default function ConfigBar({ onRestart, dim }: ConfigBarProps) {
  const { settings, update } = useSettings()

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-center gap-x-3 gap-y-2 transition-opacity duration-300',
        dim ? 'pointer-events-none opacity-0' : 'opacity-100'
      )}
    >
      <div className="seg">
        {MODES.map((mode) => (
          <button
            key={mode.id}
            className="pill"
            data-active={settings.mode === mode.id}
            onClick={() => update({ mode: mode.id })}
          >
            {mode.label}
          </button>
        ))}
      </div>

      <span className="hidden h-4 w-px bg-line sm:block" />

      {settings.mode === 'time' && (
        <div className="flex items-center gap-1">
          {TIME_LIMITS.map((limit) => (
            <button
              key={limit}
              className="pill"
              data-active={settings.timeLimit === limit}
              onClick={() => update({ timeLimit: limit })}
            >
              {limit}s
            </button>
          ))}
        </div>
      )}

      {settings.mode === 'words' && (
        <div className="flex items-center gap-1">
          {WORD_LIMITS.map((limit) => (
            <button
              key={limit}
              className="pill"
              data-active={settings.wordLimit === limit}
              onClick={() => update({ wordLimit: limit })}
            >
              {limit}
            </button>
          ))}
        </div>
      )}

      <span className="hidden h-4 w-px bg-line sm:block" />

      <div className="flex items-center gap-1">
        {DIFFICULTIES.map((diff) => (
          <button
            key={diff.id}
            className="pill"
            data-active={settings.difficulty === diff.id}
            onClick={() => update({ difficulty: diff.id })}
          >
            {diff.label}
          </button>
        ))}
      </div>

      {settings.mode !== 'quote' && (
        <>
          <span className="hidden h-4 w-px bg-line sm:block" />
          <div className="flex items-center gap-1">
            <button
              className="pill"
              data-active={settings.punctuation}
              onClick={() => update({ punctuation: !settings.punctuation })}
            >
              punctuation
            </button>
            <button
              className="pill"
              data-active={settings.numbers}
              onClick={() => update({ numbers: !settings.numbers })}
            >
              numbers
            </button>
          </div>
        </>
      )}

      <button
        className="icon-btn ml-1"
        onClick={onRestart}
        title="Restart test (Tab)"
        aria-label="Restart test"
      >
        <RotateCcw size={16} />
      </button>
    </div>
  )
}
