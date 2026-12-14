import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  FinishedResult,
  KeyStatDelta,
  MissedKeyEntry,
  Settings,
  SoundProfile,
  TestSample
} from '../types'
import { useSettings } from '../context/SettingsContext'
import {
  getQuote,
  getTimeWords,
  getWeakKeyWords,
  getWords,
  recordKeyStats,
  recordMissedWords,
  saveResult
} from '../lib/api'
import { applySentenceCase, applySentenceCaseToRemaining } from '../lib/capitalize'
import { computeConsistency } from '../lib/lessons'
import { decorateWords } from '../lib/modifiers'
import { playClick } from '../lib/sound'

export type TypingStatus = 'idle' | 'running' | 'finished'
export type FlowLevel = 0 | 1 | 2 | 3

const ASCII_LETTER_RE = /^[a-zA-Z]$/
const TRACKABLE_KEY_RE = /^[a-z0-9'\-.,;:!?]$/
const TIME_STREAM_THRESHOLD = 65
const TIME_STREAM_BATCH = 100
const MAX_SAMPLES = 3600

interface EngineConfig {
  mode: Settings['mode']
  timeLimit: number
  wordLimit: number
  quoteLength: Settings['quoteLength']
  difficulty: Settings['difficulty']
  punctuation: boolean
  numbers: boolean
  sound: boolean
  soundVolume: number
  soundProfile: SoundProfile
  weakKeys: string[] | null
  customWords: string[] | null
  preserveCase: boolean
}

export interface EngineOverrides {
  mode?: Settings['mode']
  timeLimit?: number
  wordLimit?: number
  difficulty?: Settings['difficulty']
  punctuation?: boolean
  numbers?: boolean
  weakKeys?: string[]
  customWords?: string[]
  preserveCase?: boolean
  key?: string
}

export interface TypingEngine {
  words: string[]
  typedWords: string[]
  activeIndex: number
  status: TypingStatus
  elapsed: number
  timeLeft: number
  wpm: number
  rawWpm: number
  accuracy: number
  errors: number
  streak: number
  maxStreak: number
  flowLevel: FlowLevel
  progress: { done: number; total: number }
  result: FinishedResult | null
  samples: TestSample[]
  loading: boolean
  switching: boolean
  capsLock: boolean
  numLock: boolean
  mode: Settings['mode']
  timeLimit: number
  /** KeyboardEvent.code of the most recent physical key press. */
  lastCode: string | null
  /** Whether that press matched the expected character. */
  lastCorrect: boolean
  /** Advances on every printable key press so same-finger repeats animate. */
  pressId: number
  /** The character the user is expected to type next, if any. */
  expectedChar: string | null
  /** Trigger a keystroke from clicking the on-screen mechanical keyboard. */
  pressVirtualKey: (code: string, char?: string) => void
  restart: () => void
  repeatSame: () => void
}

export function useTypingEngine(enabled: boolean, overrides?: EngineOverrides): TypingEngine {
  const { settings, loaded } = useSettings()

  const [words, setWords] = useState<string[]>([])
  const [typedWords, setTypedWords] = useState<string[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const [status, setStatus] = useState<TypingStatus>('idle')
  const [elapsed, setElapsed] = useState(0)
  const [result, setResult] = useState<FinishedResult | null>(null)
  const [samples, setSamples] = useState<TestSample[]>([])
  const [loading, setLoading] = useState(true)
  const [switching, setSwitching] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const [numLock, setNumLock] = useState(false)
  const [lastCode, setLastCode] = useState<string | null>(null)
  const [lastCorrect, setLastCorrect] = useState(false)
  const [pressId, setPressId] = useState(0)
  const [, forceRender] = useState(0)

  const wordsRef = useRef<string[]>([])
  const typedRef = useRef<string[]>([])
  const activeRef = useRef(0)
  const statusRef = useRef<TypingStatus>('idle')
  const startRef = useRef<number | null>(null)
  const totalTypedRef = useRef(0)
  const totalCorrectRef = useRef(0)
  const errorsRef = useRef(0)
  const streakRef = useRef(0)
  const maxStreakRef = useRef(0)
  const missedWordIndicesRef = useRef<Set<number>>(new Set())
  const samplesRef = useRef<TestSample[]>([])
  const keyStatsRef = useRef<Map<string, { hits: number; misses: number }>>(new Map())
  const loadGenerationRef = useRef(0)
  const appendingRef = useRef(false)
  const capsLockRef = useRef(false)
  const numLockRef = useRef(false)
  const runIdRef = useRef(0)

  const syncNumLock = useCallback((nextNum: boolean) => {
    if (numLockRef.current === nextNum) return
    numLockRef.current = nextNum
    setNumLock(nextNum)
  }, [])

  const syncCapsLock = useCallback((nextCaps: boolean) => {
    if (capsLockRef.current === nextCaps) return
    capsLockRef.current = nextCaps
    setCapsLock(nextCaps)
    if (statusRef.current === 'finished') return
    if (configRef.current.preserveCase) return
    const updated = applySentenceCaseToRemaining(
      wordsRef.current,
      typedRef.current,
      activeRef.current,
      nextCaps
    )
    if (updated !== wordsRef.current) {
      wordsRef.current = updated
      setWords(updated)
    }
  }, [])

  const weakKeySignature = overrides?.weakKeys?.join(',') ?? ''
  const customWordsSignature = overrides?.customWords?.join('\u0001') ?? ''

  const config = useMemo<EngineConfig>(
    () => ({
      mode: overrides?.mode ?? settings.mode,
      timeLimit: overrides?.timeLimit ?? settings.timeLimit,
      wordLimit: overrides?.wordLimit ?? settings.wordLimit,
      quoteLength: settings.quoteLength,
      difficulty: overrides?.difficulty ?? settings.difficulty,
      punctuation: overrides?.punctuation ?? settings.punctuation,
      numbers: overrides?.numbers ?? settings.numbers,
      sound: settings.sound,
      soundVolume: settings.soundVolume,
      soundProfile: settings.soundProfile,
      weakKeys: overrides?.weakKeys?.length ? overrides.weakKeys : null,
      customWords: overrides?.customWords?.length ? overrides.customWords : null,
      preserveCase: Boolean(overrides?.preserveCase)
    }),
    [
      settings.mode,
      settings.timeLimit,
      settings.wordLimit,
      settings.quoteLength,
      settings.difficulty,
      settings.punctuation,
      settings.numbers,
      settings.sound,
      settings.soundVolume,
      settings.soundProfile,
      overrides?.mode,
      overrides?.timeLimit,
      overrides?.wordLimit,
      overrides?.difficulty,
      overrides?.punctuation,
      overrides?.numbers,
      overrides?.preserveCase,
      weakKeySignature,
      customWordsSignature
    ]
  )

  const configRef = useRef<EngineConfig>(config)

  useEffect(() => {
    configRef.current = config
  }, [config])

  const trackKeyOutcome = useCallback((expected: string, isCorrect: boolean) => {
    const key = expected.toLowerCase()
    if (!TRACKABLE_KEY_RE.test(key)) return
    const current = keyStatsRef.current.get(key) ?? { hits: 0, misses: 0 }
    if (isCorrect) current.hits += 1
    else current.misses += 1
    keyStatsRef.current.set(key, current)
  }, [])

  const resetRunState = useCallback((nextWords: string[]) => {
    const empty = new Array(nextWords.length).fill('')
    runIdRef.current += 1
    wordsRef.current = nextWords
    typedRef.current = empty
    activeRef.current = 0
    statusRef.current = 'idle'
    startRef.current = null
    totalTypedRef.current = 0
    totalCorrectRef.current = 0
    errorsRef.current = 0
    streakRef.current = 0
    maxStreakRef.current = 0
    missedWordIndicesRef.current.clear()
    samplesRef.current = []
    keyStatsRef.current.clear()

    setWords(nextWords)
    setTypedWords(empty)
    setActiveIndex(0)
    setStatus('idle')
    setElapsed(0)
    setResult(null)
    setSamples([])
    setLoading(false)
    setSwitching(false)
  }, [])

  const finish = useCallback((endTime: number) => {
    if (statusRef.current !== 'running') return
    const start = startRef.current
    if (!start) return
    const cfg = configRef.current
    const currentRunId = runIdRef.current

    let duration = (endTime - start) / 1000
    if (cfg.mode === 'time') duration = Math.min(duration, cfg.timeLimit)
    if (duration < 0.05) duration = 0.05

    const minutes = duration / 60
    const totalTyped = totalTypedRef.current
    const totalCorrect = totalCorrectRef.current
    const wpm = Math.round(totalCorrect / 5 / minutes)
    const rawWpm = Math.round(totalTyped / 5 / minutes)
    const accuracy = totalTyped ? Math.round((totalCorrect / totalTyped) * 1000) / 10 : 100

    const finalSample: TestSample = {
      t: Math.round(duration * 10) / 10,
      wpm,
      raw: rawWpm,
      errors: errorsRef.current
    }
    const allSamples = [...samplesRef.current, finalSample]
    samplesRef.current = allSamples
    setSamples(allSamples)

    const consistency = computeConsistency(allSamples, accuracy)
    const maxStreak = maxStreakRef.current

    // Collect unique missed words in the order they appeared
    const missedWords: string[] = []
    const seenMissed = new Set<string>()
    const sortedIndices = Array.from(missedWordIndicesRef.current).sort((a, b) => a - b)
    for (const idx of sortedIndices) {
      const rawWord = wordsRef.current[idx]
      if (!rawWord) continue
      const key = rawWord.toLowerCase()
      if (!seenMissed.has(key)) {
        seenMissed.add(key)
        missedWords.push(rawWord)
      }
    }

    const missedKeys: MissedKeyEntry[] = Array.from(keyStatsRef.current.entries())
      .filter(([, counts]) => counts.misses > 0)
      .map(([key, counts]) => ({ key, misses: counts.misses }))
      .sort((a, b) => b.misses - a.misses || a.key.localeCompare(b.key))
      .slice(0, 8)

    const modeLimit =
      cfg.mode === 'time' ? cfg.timeLimit : cfg.mode === 'words' ? wordsRef.current.length : 0

    const promptWords =
      cfg.mode === 'time'
        ? wordsRef.current.slice(0, Math.max(activeRef.current + 1, 20))
        : [...wordsRef.current]

    const finished: FinishedResult = {
      wpm,
      rawWpm,
      accuracy,
      consistency,
      maxStreak,
      errors: errorsRef.current,
      duration,
      samples: allSamples,
      mode: cfg.mode,
      modeLimit,
      correctChars: totalCorrect,
      incorrectChars: totalTyped - totalCorrect,
      totalChars: totalTyped,
      missedWords,
      missedKeys,
      promptWords,
      isPersonalBest: false
    }

    setElapsed(duration)
    setResult(finished)
    setStatus('finished')
    statusRef.current = 'finished'

    if (totalTyped > 0) {
      void saveResult({
        wpm,
        raw_wpm: rawWpm,
        accuracy,
        consistency,
        max_streak: maxStreak,
        mode: cfg.mode,
        mode_limit: modeLimit,
        errors: errorsRef.current,
        duration: Math.round(duration * 10) / 10
      })
        .then((saved) => {
          if (saved.is_personal_best && runIdRef.current === currentRunId) {
            setResult((current) => (current ? { ...current, isPersonalBest: true } : current))
          }
        })
        .catch(() => undefined)

      if (keyStatsRef.current.size > 0) {
        const deltas: KeyStatDelta[] = Array.from(keyStatsRef.current.entries()).map(
          ([key, counts]) => ({
            key,
            hits: counts.hits,
            misses: counts.misses
          })
        )
        void recordKeyStats(deltas).catch(() => undefined)
      }

      if (missedWords.length > 0) {
        void recordMissedWords(missedWords).catch(() => undefined)
      }
    }
  }, [])

  const appendMoreTimeWords = useCallback(async () => {
    if (appendingRef.current) return
    const cfg = configRef.current
    if (cfg.mode !== 'time' || statusRef.current !== 'running') return
    appendingRef.current = true
    const generation = loadGenerationRef.current

    try {
      const pool = await getTimeWords(cfg.difficulty, TIME_STREAM_BATCH)
      if (generation !== loadGenerationRef.current || statusRef.current !== 'running') return
      let chunk = decorateWords(pool, cfg)
      if (!chunk.length) return

      const prevWords = wordsRef.current
      const lastWord = prevWords[prevWords.length - 1] ?? ''
      if (capsLockRef.current) {
        // Preserve sentence-case boundary across appended chunks.
        const withBoundary = applySentenceCase([lastWord, ...chunk], true)
        chunk = withBoundary.slice(1)
      } else {
        chunk = chunk.map((w) => w.toLowerCase())
      }

      const mergedWords = [...prevWords, ...chunk]
      const mergedTyped = [...typedRef.current, ...new Array(chunk.length).fill('')]
      wordsRef.current = mergedWords
      typedRef.current = mergedTyped
      setWords(mergedWords)
      setTypedWords(mergedTyped)
    } catch {
      // ignore transient stream fetch errors
    } finally {
      appendingRef.current = false
    }
  }, [])

  const loadTest = useCallback(async () => {
    const generation = ++loadGenerationRef.current
    appendingRef.current = false
    const cfg = configRef.current
    const isInitialLoad = wordsRef.current.length === 0

    let switchTimer: number | null = null
    if (isInitialLoad) {
      setLoading(true)
    } else {
      switchTimer = window.setTimeout(() => {
        if (generation === loadGenerationRef.current) {
          setSwitching(true)
        }
      }, 100)
    }

    let nextWords: string[] = []
    try {
      if (cfg.customWords && cfg.customWords.length > 0) {
        nextWords = [...cfg.customWords]
      } else if (cfg.weakKeys && cfg.weakKeys.length > 0) {
        const pool = await getWeakKeyWords(cfg.weakKeys, cfg.wordLimit)
        nextWords = decorateWords(pool, { punctuation: false, numbers: false })
      } else if (cfg.mode === 'quote') {
        const quote = await getQuote(cfg.difficulty, cfg.quoteLength)
        nextWords = quote.toLowerCase().split(/\s+/).filter(Boolean)
      } else if (cfg.mode === 'time') {
        const initialCount = Math.max(140, cfg.timeLimit * 3)
        const pool = await getTimeWords(cfg.difficulty, initialCount)
        nextWords = decorateWords(pool, cfg)
      } else {
        const pool = await getWords(cfg.difficulty, cfg.wordLimit)
        nextWords = decorateWords(pool, cfg)
      }
    } catch {
      nextWords = ['the', 'quick', 'brown', 'fox', 'jumps', 'over', 'the', 'lazy', 'dog.']
    } finally {
      if (switchTimer !== null) {
        window.clearTimeout(switchTimer)
      }
    }

    if (generation !== loadGenerationRef.current) return

    if (!nextWords.length) nextWords = ['the', 'quick', 'brown', 'fox.']
    if (!cfg.preserveCase) {
      nextWords = applySentenceCase(nextWords, capsLockRef.current)
    }

    resetRunState(nextWords)
  }, [resetRunState])

  const restart = useCallback(() => {
    void loadTest()
  }, [loadTest])

  const repeatSame = useCallback(() => {
    if (!wordsRef.current.length) {
      void loadTest()
      return
    }
    const copy = [...wordsRef.current]
    resetRunState(copy)
  }, [loadTest, resetRunState])

  const configKey = `${config.mode}|${config.timeLimit}|${config.wordLimit}|${config.mode === 'quote' ? config.quoteLength : ''}|${config.difficulty}|${config.punctuation}|${config.numbers}|${weakKeySignature}|${customWordsSignature}|${overrides?.key ?? ''}`

  useEffect(() => {
    if (!loaded) return
    void loadTest()
  }, [loaded, configKey, loadTest])

  const startClock = useCallback(() => {
    if (statusRef.current !== 'idle') return
    startRef.current = performance.now()
    statusRef.current = 'running'
    setStatus('running')
    setElapsed(0)
  }, [])

  const handleChar = useCallback(
    (char: string) => {
      const idx = activeRef.current
      const target = wordsRef.current[idx]
      if (!target) return
      if (statusRef.current === 'finished') return

      if (statusRef.current === 'idle') startClock()

      const current = typedRef.current[idx] ?? ''

      // Never append extra overflow characters past target.length so centered lines never shift or shake.
      if (current.length >= target.length) {
        totalTypedRef.current += 1
        errorsRef.current += 1
        streakRef.current = 0
        missedWordIndicesRef.current.add(idx)
        setLastCorrect(false)
        if (configRef.current.sound) {
          playClick('error', configRef.current.soundVolume, configRef.current.soundProfile)
        }
        forceRender((n) => n + 1)
        return
      }

      const expected = target[current.length]
      let isCorrect = expected !== undefined && char === expected
      let storedChar = char

      if (
        !configRef.current.preserveCase &&
        capsLockRef.current &&
        expected !== undefined &&
        ASCII_LETTER_RE.test(char) &&
        ASCII_LETTER_RE.test(expected)
      ) {
        isCorrect = char.toLowerCase() === expected.toLowerCase()
        storedChar = isCorrect ? expected : char.toLowerCase()
      }

      // Feed the live keyboard: did this press match what was expected?
      setLastCorrect(isCorrect)

      if (expected !== undefined) {
        trackKeyOutcome(expected, isCorrect)
      }

      totalTypedRef.current += 1
      if (isCorrect) {
        totalCorrectRef.current += 1
        streakRef.current += 1
        if (streakRef.current > maxStreakRef.current) {
          maxStreakRef.current = streakRef.current
        }
      } else {
        errorsRef.current += 1
        streakRef.current = 0
        missedWordIndicesRef.current.add(idx)
      }

      if (configRef.current.sound) {
        playClick(
          isCorrect ? 'key' : 'error',
          configRef.current.soundVolume,
          configRef.current.soundProfile
        )
      }

      const next = current + storedChar
      const nextTyped = [...typedRef.current]
      nextTyped[idx] = next
      typedRef.current = nextTyped
      setTypedWords(nextTyped)

      const isLast = idx === wordsRef.current.length - 1
      if (configRef.current.mode !== 'time' && isLast && next.length >= target.length) {
        if (next !== target) missedWordIndicesRef.current.add(idx)
        finish(performance.now())
      }
    },
    [finish, startClock, trackKeyOutcome]
  )

  const handleSpace = useCallback(() => {
    const idx = activeRef.current
    const target = wordsRef.current[idx]
    if (!target) return
    if (statusRef.current === 'finished') return

    const current = typedRef.current[idx] ?? ''
    if (!current) return

    if (statusRef.current === 'idle') startClock()

    totalTypedRef.current += 1
    if (current === target) {
      totalCorrectRef.current += 1
      streakRef.current += 1
      if (streakRef.current > maxStreakRef.current) {
        maxStreakRef.current = streakRef.current
      }
    } else {
      errorsRef.current += 1
      streakRef.current = 0
      missedWordIndicesRef.current.add(idx)
    }

    if (configRef.current.sound) {
      playClick('space', configRef.current.soundVolume, configRef.current.soundProfile)
    }

    const isLast = idx === wordsRef.current.length - 1
    if (isLast) {
      if (configRef.current.mode === 'time') {
        void appendMoreTimeWords()
        return
      }
      finish(performance.now())
      return
    }

    const nextIndex = idx + 1
    activeRef.current = nextIndex
    setActiveIndex(nextIndex)

    if (
      configRef.current.mode === 'time' &&
      wordsRef.current.length - nextIndex <= TIME_STREAM_THRESHOLD
    ) {
      void appendMoreTimeWords()
    }
  }, [appendMoreTimeWords, finish, startClock])

  const handleBackspace = useCallback(() => {
    if (statusRef.current === 'finished') return
    const idx = activeRef.current
    const current = typedRef.current[idx] ?? ''

    if (current.length > 0) {
      const nextTyped = [...typedRef.current]
      nextTyped[idx] = current.slice(0, -1)
      typedRef.current = nextTyped
      setTypedWords(nextTyped)
      if (configRef.current.sound) {
        playClick('key', configRef.current.soundVolume, configRef.current.soundProfile)
      }
    } else if (idx > 0) {
      activeRef.current = idx - 1
      setActiveIndex(idx - 1)
    }
  }, [])

  const pressVirtualKey = useCallback(
    (code: string, char?: string) => {
      if (!enabled) return
      if (code === 'CapsLock') {
        syncCapsLock(!capsLockRef.current)
        return
      }
      if (code === 'Tab') {
        restart()
        return
      }
      if (code === 'Backspace') {
        setLastCode('Backspace')
        setLastCorrect(false)
        setPressId((id) => id + 1)
        handleBackspace()
        return
      }
      if (code === 'Space' || char === ' ') {
        setLastCode('Space')
        setLastCorrect(true)
        setPressId((id) => id + 1)
        handleSpace()
        return
      }
      if (char && char.length === 1) {
        const nextChar =
          capsLockRef.current && ASCII_LETTER_RE.test(char) ? char.toUpperCase() : char
        setLastCode(code)
        setLastCorrect(true)
        setPressId((id) => id + 1)
        handleChar(nextChar)
      }
    },
    [enabled, handleBackspace, handleChar, handleSpace, restart, syncCapsLock]
  )

  useEffect(() => {
    if (!enabled) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return
      if (typeof event.getModifierState === 'function') {
        syncCapsLock(event.getModifierState('CapsLock'))
        syncNumLock(event.getModifierState('NumLock'))
      }
      if (event.key === 'CapsLock') return
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === 'Tab') {
        event.preventDefault()
        restart()
        return
      }
      if (event.key === 'Escape') {
        if (statusRef.current === 'running') {
          event.preventDefault()
          finish(performance.now())
        }
        return
      }
      if (event.key === 'Backspace') {
        event.preventDefault()
        setLastCode(event.code || 'Backspace')
        setLastCorrect(false)
        setPressId((id) => id + 1)
        handleBackspace()
        return
      }
      if (event.key === ' ') {
        event.preventDefault()
        setLastCode(event.code || 'Space')
        setLastCorrect(true)
        setPressId((id) => id + 1)
        handleSpace()
        return
      }
      if (event.key.length === 1) {
        event.preventDefault()
        setLastCode(event.code || null)
        setLastCorrect(true)
        setPressId((id) => id + 1)
        handleChar(event.key)
      }
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (typeof event.getModifierState === 'function') {
        syncCapsLock(event.getModifierState('CapsLock'))
        syncNumLock(event.getModifierState('NumLock'))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [
    enabled,
    restart,
    finish,
    handleBackspace,
    handleSpace,
    handleChar,
    syncCapsLock,
    syncNumLock
  ])

  useEffect(() => {
    if (status !== 'running') return
    const interval = window.setInterval(() => {
      const start = startRef.current
      if (!start) return
      const secs = (performance.now() - start) / 1000
      setElapsed(secs)
      if (configRef.current.mode === 'time' && secs >= configRef.current.timeLimit) {
        finish(performance.now())
      }
    }, 100)
    return () => window.clearInterval(interval)
  }, [status, finish])

  useEffect(() => {
    if (status !== 'running') return
    const interval = window.setInterval(() => {
      const start = startRef.current
      if (!start) return
      const secs = (performance.now() - start) / 1000
      if (secs < 0.6) return
      const minutes = secs / 60
      const sample: TestSample = {
        t: Math.round(secs * 10) / 10,
        wpm: Math.round(totalCorrectRef.current / 5 / minutes),
        raw: Math.round(totalTypedRef.current / 5 / minutes),
        errors: errorsRef.current
      }
      const nextSamples =
        samplesRef.current.length >= MAX_SAMPLES
          ? [...samplesRef.current.slice(samplesRef.current.length - MAX_SAMPLES + 1), sample]
          : [...samplesRef.current, sample]
      samplesRef.current = nextSamples
      setSamples(nextSamples)
    }, 1000)
    return () => window.clearInterval(interval)
  }, [status])

  const { wpm, rawWpm, accuracy } = useMemo(() => {
    const minutes = elapsed / 60
    if (!Number.isFinite(minutes) || minutes <= 0 || status === 'idle') {
      return { wpm: 0, rawWpm: 0, accuracy: 100 }
    }
    const typed = totalTypedRef.current
    const correct = totalCorrectRef.current
    const safeWpm = Math.max(0, Math.round(correct / 5 / minutes))
    const safeRaw = Math.max(0, Math.round(typed / 5 / minutes))
    const safeAcc = typed
      ? Math.max(0, Math.min(100, Math.round((correct / typed) * 1000) / 10))
      : 100
    return {
      wpm: Number.isFinite(safeWpm) ? safeWpm : 0,
      rawWpm: Number.isFinite(safeRaw) ? safeRaw : 0,
      accuracy: Number.isFinite(safeAcc) ? safeAcc : 100
    }
  }, [elapsed, status, typedWords])

  const streak = streakRef.current
  const maxStreak = maxStreakRef.current
  const flowLevel: FlowLevel =
    status !== 'running'
      ? 0
      : streak >= 65 && accuracy >= 98
        ? 3
        : streak >= 35 && accuracy >= 97
          ? 2
          : streak >= 15 && accuracy >= 96
            ? 1
            : 0

  const timeLeft = config.mode === 'time' ? Math.max(0, config.timeLimit - elapsed) : 0

  const progress = {
    done: Math.min(activeIndex, words.length),
    total: words.length
  }

  // What the user must type next, so the on-screen keyboard can highlight it.
  const expectedChar = useMemo(() => {
    if (status === 'finished') return null
    const target = words[activeIndex]
    if (!target) return null
    const typed = typedWords[activeIndex] ?? ''
    if (typed.length >= target.length) return ' '
    return target[typed.length] ?? null
  }, [words, typedWords, activeIndex, status])

  return {
    words,
    typedWords,
    activeIndex,
    status,
    elapsed,
    timeLeft,
    wpm,
    rawWpm,
    accuracy,
    errors: errorsRef.current,
    streak,
    maxStreak,
    flowLevel,
    progress,
    result,
    samples,
    loading,
    switching,
    capsLock,
    numLock,
    mode: config.mode,
    timeLimit: config.timeLimit,
    lastCode,
    lastCorrect,
    pressId,
    expectedChar,
    pressVirtualKey,
    restart,
    repeatSame
  }
}
