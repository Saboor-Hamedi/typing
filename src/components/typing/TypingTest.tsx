import { useCallback, useEffect, useRef } from 'react'
import { Eye, EyeOff, Volume2, VolumeX } from 'lucide-react'
import { useSettings } from '../../context/SettingsContext'
import { useTypingEngine } from '../../hooks/useTypingEngine'
import { isTauri } from '../../lib/api'
import ConfigBar from './ConfigBar'
import WordStream from './WordStream'
import TypingStats from './TypingStats'
import ResultsPanel from './ResultsPanel'

interface TypingTestProps {
  onNavigateHistory: () => void
}

function LoadingStream() {
  return (
    <div className="typing-window" aria-hidden="true">
      <div className="typing-track flex h-full flex-col justify-center gap-[0.55em]">
        {[100, 92, 64].map((width, i) => (
          <div
            key={i}
            className="h-[0.85em] animate-pulse rounded-full bg-elevated/60"
            style={{ width: `${width}%`, animationDelay: `${i * 90}ms` }}
          />
        ))}
      </div>
    </div>
  )
}

export default function TypingTest({ onNavigateHistory }: TypingTestProps) {
  const { settings, update } = useSettings()
  const engine = useTypingEngine(true)
  const inputRef = useRef<HTMLInputElement>(null)
  const finished = engine.status === 'finished' && !!engine.result

  const focusTyping = useCallback(() => {
    inputRef.current?.focus({ preventScroll: true })
    if (isTauri()) {
      void import('@tauri-apps/api/window')
        .then(({ getCurrentWindow }) => getCurrentWindow().setFocus())
        .catch(() => undefined)
    }
  }, [])

  useEffect(() => {
    focusTyping()
    const onFocus = () => inputRef.current?.focus({ preventScroll: true })
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [focusTyping])

  useEffect(() => {
    if (engine.loading) focusTyping()
  }, [engine.loading, focusTyping])

  const restart = useCallback(() => {
    engine.restart()
    focusTyping()
  }, [engine.restart, focusTyping])

  return (
    <div className="relative mx-auto flex w-full max-w-[940px] flex-col">
      <input
        ref={inputRef}
        aria-hidden="true"
        tabIndex={-1}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        value=""
        onChange={() => undefined}
        className="pointer-events-none absolute left-1/2 top-0 h-px w-px -translate-x-1/2 opacity-0"
      />

      <div className="mb-5 flex items-center justify-center gap-3 text-[10px] font-medium uppercase tracking-[0.22em] text-faint">
        <span className="h-px w-8 bg-gradient-to-r from-transparent to-line" />
        <span className="flex items-center gap-2">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              engine.status === 'running' ? 'animate-pulse bg-accent' : 'bg-faint/50'
            }`}
          />
          {settings.mode} · {settings.difficulty}
        </span>
        <span className="h-px w-8 bg-gradient-to-l from-transparent to-line" />
      </div>

      <div className="mb-9 flex justify-center">
        <ConfigBar onRestart={restart} dim={engine.status === 'running'} />
      </div>

      {finished && engine.result ? (
        <ResultsPanel
          result={engine.result}
          onRestart={restart}
          onHistory={onNavigateHistory}
        />
      ) : (
        <>
          <div className="relative cursor-text" onClick={focusTyping}>
            <div className="typing-spotlight" />
            {engine.loading ? <LoadingStream /> : <WordStream engine={engine} />}
          </div>

          <TypingStats engine={engine} />

          <div className="mt-5 flex items-center justify-between text-[11px] text-faint">
            <span>
              <kbd className="rounded bg-elevated/60 px-1.5 py-0.5 text-sub">tab</kbd> restart
              <span className="mx-2 opacity-40">·</span>
              <kbd className="rounded bg-elevated/60 px-1.5 py-0.5 text-sub">esc</kbd> finish
            </span>
            <div className="flex items-center gap-1">
              <button
                className="icon-btn"
                title={settings.sound ? 'Mute key sounds' : 'Enable key sounds'}
                onClick={(event) => {
                  update({ sound: !settings.sound })
                  event.currentTarget.blur()
                  focusTyping()
                }}
              >
                {settings.sound ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </button>
              <button
                className="icon-btn"
                title={settings.blindMode ? 'Disable blind mode' : 'Enable blind mode'}
                onClick={(event) => {
                  update({ blindMode: !settings.blindMode })
                  event.currentTarget.blur()
                  focusTyping()
                }}
              >
                {settings.blindMode ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
