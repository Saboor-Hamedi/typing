import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  Crosshair,
  Eye,
  EyeOff,
  Flame,
  GraduationCap,
  Hand,
  Lightbulb,
  Target,
  TextCursor,
  Volume1,
  Volume2,
  VolumeX,
  X
} from 'lucide-react'
import { useLevelProgress } from '../../context/LevelProgressContext'
import { useSettings } from '../../context/SettingsContext'
import { useTypingEngine } from '../../hooks/useTypingEngine'
import { isTauri, saveLessonAttempt } from '../../lib/api'
import { CARET_STYLES } from '../../lib/carets'
import {
  buildLessonWords,
  buildMissedWordsDrill,
  getNextLesson,
  type LessonDefinition
} from '../../lib/lessons'
import { LEVEL_COUNT, getLevel, levelTier, type LevelDefinition } from '../../lib/levels'
import { KEYBOARD_LIGHTING_MODES } from '../../lib/lighting'
import { SOUND_PROFILES, playClick } from '../../lib/sound'
import { cn } from '../../lib/utils'
import type { SoundProfile } from '../../types'
import LevelArt from '../levels/LevelArt'
import CaretPreview from './CaretPreview'
import ComputerThemeRail from './ComputerThemeRail'
import ComputerWorkstation from './ComputerWorkstation'
import VirtualKeyboard from './VirtualKeyboard'
import WordStream from './WordStream'
import ResultsPanel from './ResultsPanel'

interface TypingTestProps {
  onNavigateHistory: () => void
  level?: LevelDefinition | null
  onExitLevel?: () => void
  onStartLevel?: (level: LevelDefinition) => void
  lesson?: LessonDefinition | null
  onExitLesson?: () => void
  onStartLesson?: (lesson: LessonDefinition) => void
  weakKeys?: string[] | null
  onExitWeakKeys?: () => void
  missedWordsDrill?: string[] | null
  onDrillMissedWords?: (words: string[]) => void
  onExitMissedWordsDrill?: () => void
  zen?: boolean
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
    <div className="typing-level-objective mb-8 flex flex-wrap items-center gap-3.5 rounded-2xl border border-line/60 bg-surface/80 p-3">
      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl ring-1 ring-line/60">
        <LevelArt level={level} eager />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-accent">
          level {level.level} · {levelTier(level.level)}
        </div>
        <div className="mt-0.5 truncate text-[13px] font-semibold text-text">{level.name}</div>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] font-medium text-sub">
          <span className="rounded-full border border-line/60 bg-elevated/40 px-2 py-0.5 capitalize">
            {level.difficulty}
          </span>
          <span className="tnum rounded-full border border-line/60 bg-elevated/40 px-2 py-0.5">
            {level.wordCount} words
          </span>
          <span className="tnum inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-soft px-2.5 py-0.5 text-accent">
            <Target size={11} /> Goal {level.targetWpm} wpm · {level.targetAccuracy}%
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

function LessonObjective({
  lesson,
  outcome,
  onExit,
  onNext
}: {
  lesson: LessonDefinition
  outcome: { passed: boolean } | null
  onExit?: () => void
  onNext?: () => void
}) {
  const nextLesson = getNextLesson(lesson.id)
  return (
    <div className="typing-level-objective mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/60 bg-surface/80 px-4 py-2.5 sm:mb-5">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <GraduationCap size={17} />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[9px] font-semibold uppercase tracking-[0.18em] text-accent">
              lesson {lesson.order} · {lesson.stage}
            </span>
            <span className="text-xs font-semibold text-text">{lesson.title}</span>
            <span className="tnum inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent">
              <Target size={10} /> {lesson.targetWpm} wpm · {lesson.targetAccuracy}%
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-sub">
            <Hand size={11} className="shrink-0 text-accent/80" />
            <span className="truncate">{lesson.fingerTip}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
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
        {outcome?.passed && nextLesson && onNext && (
          <button type="button" className="btn btn-accent !px-3 !py-1.5 !text-xs" onClick={onNext}>
            Next lesson <ArrowRight size={13} />
          </button>
        )}
        {onExit && (
          <button
            type="button"
            className="text-[11px] font-medium text-sub transition-colors hover:text-text"
            onClick={onExit}
          >
            All lessons
          </button>
        )}
      </div>
    </div>
  )
}

export default function TypingTest({
  onNavigateHistory,
  level,
  onExitLevel,
  onStartLevel,
  lesson,
  onExitLesson,
  onStartLesson,
  weakKeys,
  onExitWeakKeys,
  missedWordsDrill,
  onDrillMissedWords,
  onExitMissedWordsDrill,
  zen = false
}: TypingTestProps) {
  const { settings, update } = useSettings()
  const { recordAttempt } = useLevelProgress()
  const [lessonSeed, setLessonSeed] = useState(0)

  const lessonWords = useMemo(
    () => (lesson ? buildLessonWords(lesson) : undefined),
    [lesson, lessonSeed]
  )

  const missedWordsList = useMemo(
    () =>
      missedWordsDrill && missedWordsDrill.length > 0
        ? buildMissedWordsDrill(missedWordsDrill, 24)
        : undefined,
    [missedWordsDrill]
  )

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
      : lesson && lessonWords
        ? {
            mode: 'words',
            wordLimit: lessonWords.length,
            difficulty: 'mixed',
            punctuation: false,
            numbers: false,
            customWords: lessonWords,
            preserveCase: lesson.id === 'shift-capitals',
            key: `lesson-${lesson.id}-${lessonSeed}`
          }
        : missedWordsList && missedWordsList.length > 0
          ? {
              mode: 'words',
              wordLimit: missedWordsList.length,
              difficulty: 'mixed',
              punctuation: false,
              numbers: false,
              customWords: missedWordsList,
              key: `missed-${missedWordsDrill?.join(',')}`
            }
          : weakKeys && weakKeys.length > 0
            ? {
                mode: 'words',
                wordLimit: 35,
                difficulty: 'mixed',
                punctuation: false,
                numbers: false,
                weakKeys,
                key: `weak-${weakKeys.join('')}`
              }
            : undefined
  )
  const inputRef = useRef<HTMLInputElement>(null)
  const volumeRef = useRef<HTMLDivElement>(null)
  const caretRef = useRef<HTMLDivElement>(null)
  const lightingRef = useRef<HTMLDivElement>(null)
  const savedLevelResult = useRef<object | null>(null)
  const savedLessonResult = useRef<object | null>(null)
  const [volumeOpen, setVolumeOpen] = useState(false)
  const [caretOpen, setCaretOpen] = useState(false)
  const [lightingOpen, setLightingOpen] = useState(false)
  const showHands = settings.showHands
  const [levelOutcome, setLevelOutcome] = useState<{ passed: boolean } | null>(null)
  const [lessonOutcome, setLessonOutcome] = useState<{ passed: boolean } | null>(null)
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
    if (zen) focusTyping()
  }, [zen, focusTyping])

  useEffect(() => {
    if (zen) {
      setVolumeOpen(false)
      setCaretOpen(false)
      setLightingOpen(false)
    }
  }, [zen])

  useEffect(() => {
    savedLevelResult.current = null
    setLevelOutcome(null)
  }, [level?.level])

  useEffect(() => {
    savedLessonResult.current = null
    setLessonOutcome(null)
  }, [lesson?.id])

  useEffect(() => {
    if (engine.status !== 'finished') {
      savedLevelResult.current = null
      savedLessonResult.current = null
      setLevelOutcome(null)
      setLessonOutcome(null)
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
      .then((saved) => {
        const verifiedPassed =
          Boolean(saved.completed_at) &&
          result.wpm >= level.targetWpm &&
          result.accuracy >= level.targetAccuracy
        setLevelOutcome({ passed: verifiedPassed })
      })
      .catch(() => setLevelOutcome({ passed: false }))
  }, [engine.result, engine.status, level, recordAttempt])

  useEffect(() => {
    if (!lesson || !engine.result || engine.status !== 'finished') return
    if (savedLessonResult.current === engine.result) return
    savedLessonResult.current = engine.result

    const result = engine.result
    const passed = result.wpm >= lesson.targetWpm && result.accuracy >= lesson.targetAccuracy

    void saveLessonAttempt({
      lessonId: lesson.id,
      wpm: result.wpm,
      accuracy: result.accuracy,
      consistency: result.consistency,
      passed
    })
      .then(() => setLessonOutcome({ passed }))
      .catch(() => setLessonOutcome({ passed }))
  }, [engine.result, engine.status, lesson])

  useEffect(() => {
    if (!volumeOpen && !caretOpen && !lightingOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (volumeOpen && !volumeRef.current?.contains(event.target as Node)) setVolumeOpen(false)
      if (caretOpen && !caretRef.current?.contains(event.target as Node)) setCaretOpen(false)
      if (lightingOpen && !lightingRef.current?.contains(event.target as Node)) {
        setLightingOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setVolumeOpen(false)
        setCaretOpen(false)
        setLightingOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [volumeOpen, caretOpen, lightingOpen])

  const previewVolume = (value: number, profile: SoundProfile = settings.soundProfile) => {
    if (settings.sound) playClick('key', value, profile)
  }

  const restart = useCallback(() => {
    if (lesson) {
      setLessonSeed((s) => s + 1)
    } else {
      engine.restart()
    }
    focusTyping()
  }, [engine.restart, focusTyping, lesson])

  const repeatSame = useCallback(() => {
    engine.repeatSame()
    focusTyping()
  }, [engine.repeatSame, focusTyping])

  // Stable callback so React.memo(Key) never re-renders all 61 keycaps on every keystroke
  const handleVirtualKeyPress = useCallback(
    (code: string, char?: string) => {
      engine.pressVirtualKey(code, char)
      focusTyping()
    },
    [engine.pressVirtualKey, focusTyping]
  )

  const toggleHands = useCallback(() => {
    update({ showHands: !settings.showHands })
    focusTyping()
  }, [focusTyping, settings.showHands, update])

  const sessionTitle = level
    ? `Level ${level.level} · ${level.name}`
    : lesson
      ? `Lesson ${lesson.order} · ${lesson.title}`
      : missedWordsDrill && missedWordsDrill.length > 0
        ? `Missed Words Drill · ${missedWordsList?.length ?? 24} words`
        : weakKeys && weakKeys.length > 0
          ? `Weak-Key Drill · ${weakKeys.map((k) => k.toUpperCase()).join(' ')}`
          : settings.mode === 'time'
            ? `TypingZone · Time ${settings.timeLimit}s · ${settings.difficulty}`
            : settings.mode === 'quote'
              ? `TypingZone · ${settings.quoteLength} quote · ${settings.difficulty}`
              : `TypingZone · ${settings.wordLimit} words · ${settings.difficulty}`

  const showModeRibbon = Boolean(
    level ||
    lesson ||
    (missedWordsDrill && missedWordsDrill.length > 0) ||
    (weakKeys && weakKeys.length > 0)
  )

  return (
    <div className="relative flex h-full min-h-0 w-full items-center justify-center">
      {!zen && !finished && <ComputerThemeRail onSelectComplete={focusTyping} />}

      <div
        className={`typing-test-layout relative mx-auto flex h-full min-h-0 min-w-0 flex-1 flex-col ${
          zen || finished ? 'justify-center' : 'justify-between md:pr-[168px] 2xl:pr-0'
        } max-w-[960px]`}
      >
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

        {!zen && !finished && (
          <>
            {showModeRibbon && (
              <div className="typing-status relative mb-2 flex h-6 items-center justify-center gap-3 text-[10px] font-medium uppercase tracking-[0.22em] text-faint sm:mb-2.5">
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
                  ) : lesson ? (
                    <>
                      lesson {lesson.order} · {lesson.stage} · {lesson.wordCount} words
                    </>
                  ) : missedWordsDrill && missedWordsDrill.length > 0 ? (
                    <>missed-words drill · {missedWordsList?.length ?? 24} words</>
                  ) : (
                    <>weak-key drill · 35 words</>
                  )}
                </span>
                <span className="h-px w-8 bg-gradient-to-l from-transparent to-line" />
              </div>
            )}

            {level ? (
              <LevelObjective
                level={level}
                outcome={levelOutcome}
                onExit={onExitLevel}
                onNext={() => onStartLevel?.(getLevel(level.level + 1))}
              />
            ) : lesson ? (
              <LessonObjective
                lesson={lesson}
                outcome={lessonOutcome}
                onExit={onExitLesson}
                onNext={() => {
                  const next = getNextLesson(lesson.id)
                  if (next) onStartLesson?.(next)
                }}
              />
            ) : missedWordsDrill && missedWordsDrill.length > 0 ? (
              <div className="typing-level-objective mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/60 bg-surface/80 px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Flame size={15} />
                  </span>
                  <span className="text-xs font-semibold text-text">Drilling missed words</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {missedWordsDrill.slice(0, 6).map((word) => (
                      <span
                        key={word}
                        className="rounded-md border border-accent/35 bg-accent-soft px-2 py-0.5 font-mono text-[11px] font-medium text-accent"
                      >
                        {word}
                      </span>
                    ))}
                    {missedWordsDrill.length > 6 && (
                      <span className="text-[10px] text-faint">+{missedWordsDrill.length - 6}</span>
                    )}
                  </div>
                </div>
                {onExitMissedWordsDrill && (
                  <button
                    type="button"
                    onClick={onExitMissedWordsDrill}
                    className="text-[11px] font-medium text-sub transition-colors hover:text-text"
                  >
                    Back to free typing
                  </button>
                )}
              </div>
            ) : weakKeys && weakKeys.length > 0 ? (
              <div className="typing-level-objective mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/60 bg-surface/80 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Crosshair size={15} />
                  </span>
                  <span className="text-xs font-semibold text-text">Targeting weak keys</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {weakKeys.map((key) => (
                      <kbd
                        key={key}
                        className="rounded-md border border-accent/40 bg-accent-soft px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-accent"
                      >
                        {key}
                      </kbd>
                    ))}
                  </div>
                </div>
                {onExitWeakKeys && (
                  <button
                    type="button"
                    onClick={onExitWeakKeys}
                    className="text-[11px] font-medium text-sub transition-colors hover:text-text"
                  >
                    Back to free typing
                  </button>
                )}
              </div>
            ) : null}
          </>
        )}

        {finished && engine.result ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3">
            {lesson && (
              <div className="w-full max-w-[960px]">
                <LessonObjective
                  lesson={lesson}
                  outcome={lessonOutcome}
                  onExit={onExitLesson}
                  onNext={() => {
                    const next = getNextLesson(lesson.id)
                    if (next) onStartLesson?.(next)
                  }}
                />
              </div>
            )}
            <ResultsPanel
              result={engine.result}
              onRestart={restart}
              onRepeat={repeatSame}
              onHistory={onNavigateHistory}
              onDrillMissedWords={onDrillMissedWords}
            />
          </div>
        ) : (
          <>
            {zen ? (
              <div
                className="typing-canvas cursor-text"
                data-running={engine.status === 'running'}
                data-caps={engine.capsLock}
                data-flow={engine.flowLevel}
                onClick={focusTyping}
              >
                <div className="typing-spotlight" />
                <div
                  className="caps-edge-blob"
                  data-active={engine.capsLock}
                  aria-live="polite"
                  aria-hidden={!engine.capsLock}
                >
                  <span className="caps-edge-aura" />
                  <span className="caps-edge-tab">
                    <span className="caps-edge-dot" />
                    <span className="caps-edge-label">caps</span>
                  </span>
                </div>
                {engine.loading ? <LoadingStream /> : <WordStream engine={engine} />}
              </div>
            ) : (
              <ComputerWorkstation
                engine={engine}
                sessionTitle={sessionTitle}
                onRestart={restart}
                onFocusScreen={focusTyping}
                showKeyboard={settings.showKeyboard || Boolean(lesson)}
                showPromptBar={!showModeRibbon}
                lighting={settings.keyboardLighting}
                blindMode={settings.blindMode}
                computerStyle={settings.computerStyle}
                keyboardStyle={settings.keyboardStyle}
                screenContent={
                  <div
                    className="typing-canvas cursor-text"
                    data-running={engine.status === 'running'}
                    data-caps={engine.capsLock}
                    data-flow={engine.flowLevel}
                    onClick={focusTyping}
                  >
                    <div className="typing-spotlight" />
                    {engine.loading ? <LoadingStream /> : <WordStream engine={engine} />}
                  </div>
                }
                keyboardSlot={
                  <div className="typing-keyboard">
                    <VirtualKeyboard
                      variant="workstation"
                      keyboardStyle={settings.keyboardStyle}
                      lighting={settings.keyboardLighting}
                      blindMode={settings.blindMode}
                      expectedChar={engine.expectedChar ?? undefined}
                      lastCode={engine.lastCode}
                      lastCorrect={engine.lastCorrect}
                      pressId={engine.pressId}
                      capsLock={engine.capsLock}
                      typingActive={engine.status === 'running'}
                      showHands={showHands}
                      showFingers={settings.showFingerColors || Boolean(lesson)}
                      onKeyPress={handleVirtualKeyPress}
                    />
                  </div>
                }
              />
            )}

            {!zen && (
              <div className="typing-footer relative z-20 mx-auto mt-1.5 flex w-full max-w-[820px] shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11px] text-faint sm:mt-2">
                <span className="hidden sm:inline">
                  <kbd className="rounded bg-elevated/60 px-1.5 py-0.5 text-sub">tab</kbd> restart
                  <span className="mx-2 opacity-40">·</span>
                  <kbd className="rounded bg-elevated/60 px-1.5 py-0.5 text-sub">esc</kbd> finish
                  <span className="mx-2 opacity-40">·</span>
                  <kbd
                    className={cn(
                      'rounded px-1.5 py-0.5 transition-colors',
                      engine.capsLock
                        ? 'bg-accent font-semibold text-black'
                        : 'bg-elevated/60 text-sub'
                    )}
                  >
                    caps
                  </kbd>{' '}
                  {engine.capsLock ? 'sentence case' : 'capitalize'}
                  <span className="mx-2 opacity-40">·</span>
                  <kbd className="rounded bg-elevated/60 px-1.5 py-0.5 text-sub">ctrl .</kbd> zen
                  <span className="mx-2 opacity-40">·</span>
                  <kbd
                    className={cn(
                      'rounded px-1.5 py-0.5 transition-colors',
                      settings.blindMode
                        ? 'bg-accent font-semibold text-black'
                        : 'bg-elevated/60 text-sub'
                    )}
                  >
                    ctrl e
                  </kbd>{' '}
                  blind
                </span>
                <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
                  <div ref={caretRef} className="relative">
                    <button
                      className={cn(
                        'icon-btn',
                        caretOpen && 'border-accent/40 bg-accent-soft text-accent'
                      )}
                      data-tip={`Caret style · ${
                        CARET_STYLES.find((c) => c.id === settings.caretStyle)?.label ?? 'Beam'
                      }`}
                      data-tip-align="right"
                      aria-label="Caret style"
                      aria-expanded={caretOpen}
                      onClick={() => {
                        setVolumeOpen(false)
                        setLightingOpen(false)
                        setCaretOpen((open) => !open)
                      }}
                    >
                      <TextCursor size={15} />
                    </button>

                    {caretOpen && (
                      <div
                        role="dialog"
                        aria-label="Caret style"
                        className="pop-in absolute bottom-full right-0 z-30 mb-2 w-72 rounded-2xl border border-line/80 bg-surface/95 p-3 shadow-2xl shadow-black/50 backdrop-blur-xl"
                      >
                        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">
                          <span>Caret style</span>
                          <span className="text-accent">
                            {CARET_STYLES.find((c) => c.id === settings.caretStyle)?.label}
                          </span>
                        </div>

                        <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                          {CARET_STYLES.map((item) => {
                            const active = settings.caretStyle === item.id
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                  update({ caretStyle: item.id })
                                  focusTyping()
                                }}
                                className={cn(
                                  'flex flex-col items-center gap-1 rounded-xl border px-2 py-2 transition-all',
                                  active
                                    ? 'border-accent/60 bg-accent-soft text-accent'
                                    : 'border-line/50 bg-elevated/30 text-sub hover:border-line hover:text-text'
                                )}
                              >
                                <CaretPreview style={item.id} />
                                <span className="text-[10px] font-semibold">{item.label}</span>
                              </button>
                            )
                          })}
                        </div>

                        <div className="mt-2.5 flex items-center justify-between border-t border-line/40 pt-2.5">
                          <span className="text-[11px] text-sub">Smooth glide</span>
                          <button
                            type="button"
                            onClick={() => {
                              update({ smoothCaret: !settings.smoothCaret })
                              focusTyping()
                            }}
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition-colors',
                              settings.smoothCaret
                                ? 'bg-accent text-black'
                                : 'border border-line bg-elevated text-sub'
                            )}
                          >
                            {settings.smoothCaret ? 'On' : 'Instant'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div ref={volumeRef} className="relative">
                    <button
                      className="icon-btn"
                      data-tip={
                        settings.sound
                          ? `Key sounds · ${settings.soundVolume}%`
                          : 'Key sounds muted'
                      }
                      data-tip-align="right"
                      aria-label="Key sound volume"
                      aria-expanded={volumeOpen}
                      onClick={() => {
                        setCaretOpen(false)
                        setLightingOpen(false)
                        const nextOpen = !volumeOpen
                        setVolumeOpen(nextOpen)
                        if (nextOpen) {
                          if (!settings.sound) update({ sound: true })
                          playClick('key', settings.soundVolume, settings.soundProfile)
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
                        <div className="mt-3 border-t border-line/40 pt-2.5">
                          <div className="mb-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
                            Switch profile
                          </div>
                          <div className="grid grid-cols-2 gap-1">
                            {SOUND_PROFILES.map((profile) => {
                              const active = settings.soundProfile === profile.id
                              return (
                                <button
                                  key={profile.id}
                                  type="button"
                                  onClick={() => {
                                    update({ sound: true, soundProfile: profile.id })
                                    playClick('key', settings.soundVolume, profile.id)
                                    focusTyping()
                                  }}
                                  className={cn(
                                    'rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors',
                                    active
                                      ? 'border-accent/60 bg-accent-soft text-accent'
                                      : 'border-line/50 bg-bg/40 text-sub hover:text-text'
                                  )}
                                >
                                  {profile.label}
                                </button>
                              )
                            })}
                          </div>
                        </div>
                        <div className="mt-3 flex items-center justify-between border-t border-line/40 pt-2.5">
                          <button
                            className="text-[11px] font-medium text-sub transition-colors hover:text-text"
                            onClick={() => {
                              const next = !settings.sound
                              update({ sound: next })
                              if (next)
                                playClick('key', settings.soundVolume, settings.soundProfile)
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
                        <div className="mt-2 text-[9px] text-faint">
                          Ctrl/⌘ M toggles key sounds
                        </div>
                      </div>
                    )}
                  </div>

                  <div ref={lightingRef} className="relative">
                    <button
                      className={cn(
                        'icon-btn',
                        (lightingOpen || settings.keyboardLighting !== 'off') &&
                          'border-accent/40 bg-accent-soft text-accent'
                      )}
                      data-tip={`Workstation lighting · ${
                        KEYBOARD_LIGHTING_MODES.find((m) => m.id === settings.keyboardLighting)
                          ?.label ?? 'Theme Glow'
                      }`}
                      data-tip-align="right"
                      aria-label="Workstation lighting"
                      aria-expanded={lightingOpen}
                      onClick={() => {
                        setCaretOpen(false)
                        setVolumeOpen(false)
                        setLightingOpen((open) => !open)
                      }}
                    >
                      <Lightbulb size={15} />
                    </button>

                    {lightingOpen && (
                      <div
                        role="dialog"
                        aria-label="Keyboard lighting"
                        className="pop-in absolute bottom-full right-0 z-30 mb-2 w-64 rounded-2xl border border-line/80 bg-surface/95 p-3 shadow-2xl shadow-black/50 backdrop-blur-xl"
                      >
                        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">
                          <span>TZ-65 lighting</span>
                          <span className="text-accent">
                            {
                              KEYBOARD_LIGHTING_MODES.find(
                                (m) => m.id === settings.keyboardLighting
                              )?.label
                            }
                          </span>
                        </div>

                        <div className="mt-2.5 flex flex-col gap-1.5">
                          {KEYBOARD_LIGHTING_MODES.map((preset) => {
                            const active = settings.keyboardLighting === preset.id
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => {
                                  update({ keyboardLighting: preset.id })
                                  focusTyping()
                                }}
                                className={cn(
                                  'flex items-center justify-between rounded-xl border px-2.5 py-2 text-left transition-all',
                                  active
                                    ? 'border-accent/60 bg-accent-soft text-accent'
                                    : 'border-line/50 bg-elevated/30 text-sub hover:border-line hover:text-text'
                                )}
                              >
                                <div className="min-w-0">
                                  <div className="text-[11px] font-semibold leading-tight">
                                    {preset.label}
                                  </div>
                                  <div className="mt-0.5 text-[9.5px] text-faint">
                                    {preset.hint}
                                  </div>
                                </div>
                                <div className="ml-2 flex shrink-0 items-center gap-1">
                                  {preset.swatches.map((color, idx) => (
                                    <span
                                      key={idx}
                                      className="h-3 w-3 rounded-full ring-1 ring-black/25"
                                      style={{ background: color }}
                                    />
                                  ))}
                                </div>
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    className={cn(
                      'icon-btn',
                      showHands && 'border-accent/40 bg-accent-soft text-accent'
                    )}
                    data-tip={showHands ? 'Hide typing hands' : 'Show typing hands'}
                    data-tip-align="right"
                    aria-label="Toggle typing hands"
                    aria-pressed={showHands}
                    onClick={(event) => {
                      toggleHands()
                      event.currentTarget.blur()
                    }}
                  >
                    <Hand size={15} />
                  </button>
                  <button
                    className="icon-btn"
                    data-tip={
                      settings.blindMode
                        ? 'Disable blind mode (Ctrl E)'
                        : 'Enable blind mode (Ctrl E)'
                    }
                    data-tip-align="right"
                    aria-label="Toggle blind mode"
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
            )}
          </>
        )}
      </div>
    </div>
  )
}
