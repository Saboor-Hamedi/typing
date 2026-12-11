import { useCallback, useEffect, useRef, useState } from 'react'
import { Eye, EyeOff, Volume1, Volume2, VolumeX } from 'lucide-react'
import { useSettings } from '../../context/SettingsContext'
import { useTypingEngine } from '../../hooks/useTypingEngine'
import { isTauri } from '../../lib/api'
import { playClick } from '../../lib/sound'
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
  const volumeRef = useRef<HTMLDivElement>(null)
  const [volumeOpen, setVolumeOpen] = useState(false)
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

  useEffect(() => {
    if (!volumeOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (!volumeRef.current?.contains(event.target as Node)) setVolumeOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setVolumeOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [volumeOpen])

  const previewVolume = (value: number) => {
    if (settings.sound) playClick('key', value)
  }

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

      <div className="relative mb-5 flex items-center justify-center gap-3 text-[10px] font-medium uppercase tracking-[0.22em] text-faint">
        <span className="h-px w-8 bg-gradient-to-r from-transparent to-line" />
        <span className="flex items-center gap-2">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              engine.status === 'running' ? 'animate-pulse bg-accent' : 'bg-faint/50'
            }`}
          />
          {settings.mode} · {settings.difficulty} ·{' '}
          {settings.mode === 'time'
            ? `${settings.timeLimit}s`
            : settings.mode === 'words'
              ? `${settings.wordLimit} words`
              : 'quote'}
        </span>
        <span className="h-px w-8 bg-gradient-to-l from-transparent to-line" />
        {settings.liveWpm && (
          <span className="absolute right-0 top-1/2 hidden -translate-y-1/2 items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-[9px] font-semibold tracking-[0.14em] text-accent sm:flex">
            <span
              className={`h-1 w-1 rounded-full ${
                engine.status === 'running' ? 'animate-pulse bg-accent' : 'bg-accent/40'
              }`}
            />
            <span className="tnum text-[10px]">{engine.wpm}</span>
            wpm
          </span>
        )}
      </div>

      <div className="mb-9 flex justify-center">
        <ConfigBar onRestart={restart} dim={engine.status === 'running'} />
      </div>

      {finished && engine.result ? (
        <ResultsPanel result={engine.result} onRestart={restart} onHistory={onNavigateHistory} />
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
              <div ref={volumeRef} className="relative">
                <button
                  className="icon-btn"
                  title={
                    settings.sound ? `Key sounds · ${settings.soundVolume}%` : 'Key sounds muted'
                  }
                  aria-label="Key sound volume"
                  aria-expanded={volumeOpen}
                  onClick={() => {
                    const nextOpen = !volumeOpen
                    setVolumeOpen(nextOpen)
                    if (nextOpen) {
                      if (!settings.sound) update({ sound: true })
                      playClick('key', settings.soundVolume)
                    }
                  }}
                >
                  {settings.sound ? (
                    settings.soundVolume <= 60 ? (
                      <Volume1 size={15} />
                    ) : (
                      <Volume2 size={15} />
                    )
                  ) : (
                    <VolumeX size={15} />
                  )}
                </button>

                {volumeOpen && (
                  <div
                    role="dialog"
                    aria-label="Key sound volume"
                    className="absolute bottom-full right-0 z-30 mb-2 w-60 rounded-xl border border-line/80 bg-elevated/95 p-3 shadow-2xl shadow-black/40 backdrop-blur"
                  >
                    <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">
                      <span>Key volume</span>
                      <span className="tnum text-accent">{settings.soundVolume}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={300}
                      step={5}
                      value={settings.soundVolume}
                      aria-label="Key sound volume"
                      onChange={(event) => {
                        const next = Number(event.target.value)
                        update({ soundVolume: next })
                        previewVolume(next)
                      }}
                      className="volume-slider mt-3 w-full"
                      style={{
                        background: `linear-gradient(to right, var(--c-accent) ${Math.min(
                          100,
                          settings.soundVolume / 3
                        )}%, var(--c-line) ${Math.min(100, settings.soundVolume / 3)}%)`
                      }}
                    />
                    <div className="mt-1.5 flex justify-between text-[9px] text-faint">
                      <span>quiet</span>
                      <span>300%</span>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-line/40 pt-2.5">
                      <button
                        className="text-[11px] font-medium text-sub transition-colors hover:text-text"
                        onClick={() => {
                          const next = !settings.sound
                          update({ sound: next })
                          if (next) playClick('key', settings.soundVolume)
                        }}
                      >
                        {settings.sound ? 'Mute' : 'Unmute'}
                      </button>
                      <button
                        className="text-[11px] font-medium text-accent transition-opacity hover:opacity-80"
                        onClick={() => {
                          update({ soundVolume: 100 })
                          previewVolume(100)
                        }}
                      >
                        Reset to 100%
                      </button>
                    </div>
                    <div className="mt-2 text-[9px] text-faint">Ctrl/⌘ M toggles key sounds</div>
                  </div>
                )}
              </div>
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
