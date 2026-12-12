import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Eye, EyeOff, Target, Volume1, Volume2, VolumeX, X } from 'lucide-react'
import { useLevelProgress } from '../../context/LevelProgressContext'
import { useSettings } from '../../context/SettingsContext'
import { useTypingEngine } from '../../hooks/useTypingEngine'
import { isTauri } from '../../lib/api'
import { LEVEL_COUNT, getLevel, levelTier, type LevelDefinition } from '../../lib/levels'
import { playClick } from '../../lib/sound'
import { cn } from '../../lib/utils'
import LevelArt from '../levels/LevelArt'
import ConfigBar from './ConfigBar'
import WordStream from './WordStream'
import TypingStats from './TypingStats'
import ResultsPanel from './ResultsPanel'

interface TypingTestProps {
  onNavigateHistory: () => void
  level?: LevelDefinition | null
  onExitLevel?: () => void
  onStartLevel?: (level: LevelDefinition) => void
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

function LevelObjective({
  level,
  outcome,
  onExit,
  onNext
}: {
  level: LevelDefinition
  outcome: { passed: boolean } | null
  onExit?: () => void
  onNext?: () => void
}) {
  return (
    <div className="mb-8 flex flex-wrap items-center gap-3 rounded-xl border border-line/50 bg-elevated/20 p-2.5">
      <LevelArt level={level} className="h-12 w-12 shrink-0 overflow-hidden rounded-lg" />
      <div className="min-w-0 flex-1">
        <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-accent">
          level {level.level} · {levelTier(level.level)}
        </div>
        <div className="truncate text-[12px] font-semibold text-text">{level.name}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-sub">
          <span>{level.difficulty}</span>
          <span className="text-faint">·</span>
          <span>{level.wordCount} words</span>
          <span className="text-faint">·</span>
          <span className="inline-flex items-center gap-1 text-sub">
            <Target size={12} /> {level.targetWpm} wpm / {level.targetAccuracy}%
          </span>
        </div>
      </div>

      {outcome && (
        <span
          className={cn(
            'flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]',
            outcome.passed ? 'bg-accent-soft text-accent' : 'bg-red-500/10 text-red-300'
          )}
        >
          {outcome.passed ? <Check size={12} /> : <X size={12} />}
          {outcome.passed ? 'cleared' : 'retry'}
        </span>
      )}

      {outcome?.passed && level.level < LEVEL_COUNT && onNext && (
        <button className="btn btn-accent !px-3 !py-2" onClick={onNext}>
          Next level <ArrowRight size={14} />
        </button>
      )}

      {onExit && (
        <button
          className="text-[11px] font-medium text-sub transition-colors hover:text-text"
          onClick={onExit}
        >
          All levels
        </button>
      )}
    </div>
  )
}

export default function TypingTest({
  onNavigateHistory,
  level,
  onExitLevel,
  onStartLevel
}: TypingTestProps) {
  const { settings, update } = useSettings()
  const { recordAttempt } = useLevelProgress()
  const engine = useTypingEngine(
    true,
    level
      ? {
          mode: 'words',
          wordLimit: level.wordCount,
          difficulty: level.difficulty,
          punctuation: level.punctuation,
          numbers: level.numbers,
          key: `level-${level.level}`
        }
      : undefined
  )
  const inputRef = useRef<HTMLInputElement>(null)
  const volumeRef = useRef<HTMLDivElement>(null)
  const savedLevelResult = useRef<object | null>(null)
  const [volumeOpen, setVolumeOpen] = useState(false)
  const [levelOutcome, setLevelOutcome] = useState<{ passed: boolean } | null>(null)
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
    savedLevelResult.current = null
    setLevelOutcome(null)
  }, [level?.level])

  useEffect(() => {
    if (engine.status !== 'finished') {
      savedLevelResult.current = null
      setLevelOutcome(null)
    }
  }, [engine.status])

  useEffect(() => {
    if (!level || !engine.result || engine.status !== 'finished') return
    if (savedLevelResult.current === engine.result) return
    savedLevelResult.current = engine.result

    const result = engine.result
    const passed = result.wpm >= level.targetWpm && result.accuracy >= level.targetAccuracy

    void recordAttempt({
      level: level.level,
      wpm: result.wpm,
      accuracy: result.accuracy,
      passed
    })
      .then(() => setLevelOutcome({ passed }))
      .catch(() => setLevelOutcome({ passed }))
  }, [engine.result, engine.status, level, recordAttempt])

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
          {level ? (
            <>
              level {level.level} · {level.difficulty} · {level.wordCount} words
            </>
          ) : (
            <>
              {settings.mode} · {settings.difficulty} ·{' '}
              {settings.mode === 'time'
                ? `${settings.timeLimit}s`
                : settings.mode === 'words'
                  ? `${settings.wordLimit} words`
                  : 'quote'}
            </>
          )}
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

      {level ? (
        <LevelObjective
          level={level}
          outcome={levelOutcome}
          onExit={onExitLevel}
          onNext={() => onStartLevel?.(getLevel(level.level + 1))}
        />
      ) : (
        <div className="mb-9 flex justify-center">
          <ConfigBar onRestart={restart} dim={engine.status === 'running'} />
        </div>
      )}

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
