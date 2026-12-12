import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FinishedResult, TestSample } from '../types'
import type { Settings } from '../types'
import { useSettings } from '../context/SettingsContext'
import { getQuote, getWords, saveResult } from '../lib/api'
import { decorateWords } from '../lib/modifiers'
import { playClick } from '../lib/sound'

export type TypingStatus = 'idle' | 'running' | 'finished'

interface EngineConfig {
  mode: Settings['mode']
  timeLimit: number
  wordLimit: number
  difficulty: Settings['difficulty']
  punctuation: boolean
  numbers: boolean
  sound: boolean
  soundVolume: number
}

export interface EngineOverrides {
  mode?: Settings['mode']
  timeLimit?: number
  wordLimit?: number
  difficulty?: Settings['difficulty']
  punctuation?: boolean
  numbers?: boolean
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
  progress: { done: number; total: number }
  result: FinishedResult | null
  samples: TestSample[]
  loading: boolean
  restart: () => void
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
  const [, forceRender] = useState(0)

  const wordsRef = useRef<string[]>([])
  const typedRef = useRef<string[]>([])
  const activeRef = useRef(0)
  const statusRef = useRef<TypingStatus>('idle')
  const startRef = useRef<number | null>(null)
  const totalTypedRef = useRef(0)
  const totalCorrectRef = useRef(0)
  const errorsRef = useRef(0)
  const samplesRef = useRef<TestSample[]>([])

  const config = useMemo<EngineConfig>(
    () => ({
      mode: overrides?.mode ?? settings.mode,
      timeLimit: overrides?.timeLimit ?? settings.timeLimit,
      wordLimit: overrides?.wordLimit ?? settings.wordLimit,
      difficulty: overrides?.difficulty ?? settings.difficulty,
      punctuation: overrides?.punctuation ?? settings.punctuation,
      numbers: overrides?.numbers ?? settings.numbers,
      sound: settings.sound,
      soundVolume: settings.soundVolume
    }),
    [
      settings.mode,
      settings.timeLimit,
      settings.wordLimit,
      settings.difficulty,
      settings.punctuation,
      settings.numbers,
      settings.sound,
      settings.soundVolume,
      overrides?.mode,
      overrides?.timeLimit,
      overrides?.wordLimit,
      overrides?.difficulty,
      overrides?.punctuation,
      overrides?.numbers
    ]
  )

  const configRef = useRef<EngineConfig>(config)

  useEffect(() => {
    configRef.current = config
  }, [config])

  const finish = useCallback((endTime: number) => {
    if (statusRef.current !== 'running') return
    const start = startRef.current
    if (!start) return
    const cfg = configRef.current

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

    const modeLimit = cfg.mode === 'time' ? cfg.timeLimit : cfg.mode === 'words' ? cfg.wordLimit : 0

    const finished: FinishedResult = {
      wpm,
      rawWpm,
      accuracy,
      errors: errorsRef.current,
      duration,
      samples: allSamples,
      mode: cfg.mode,
      modeLimit,
      correctChars: totalCorrect,
      incorrectChars: totalTyped - totalCorrect,
      totalChars: totalTyped
    }

    setElapsed(duration)
    setResult(finished)
    setStatus('finished')
    statusRef.current = 'finished'

    void saveResult({
      wpm,
      raw_wpm: rawWpm,
      accuracy,
      mode: cfg.mode,
      mode_limit: modeLimit,
      errors: errorsRef.current,
      duration: Math.round(duration * 10) / 10
    }).catch(() => undefined)
  }, [])

  const loadTest = useCallback(async () => {
    const cfg = configRef.current
    setLoading(true)
    setResult(null)
    setSamples([])
    samplesRef.current = []
    setStatus('idle')
    statusRef.current = 'idle'
    startRef.current = null
    totalTypedRef.current = 0
    totalCorrectRef.current = 0
    errorsRef.current = 0
    activeRef.current = 0
    setActiveIndex(0)
    setElapsed(0)

    let nextWords: string[] = []
    try {
      if (cfg.mode === 'quote') {
        const quote = await getQuote(cfg.difficulty)
        nextWords = quote.split(/\s+/).filter(Boolean)
      } else {
        const count = cfg.mode === 'time' ? Math.max(200, cfg.timeLimit * 5) : cfg.wordLimit
        const pool = await getWords(cfg.difficulty, count)
        nextWords = decorateWords(pool, cfg)
      }
    } catch {
      nextWords = ['the', 'quick', 'brown', 'fox', 'jumps', 'over', 'the', 'lazy', 'dog']
    }

    if (!nextWords.length) nextWords = ['the', 'quick', 'brown', 'fox']
    const empty = new Array(nextWords.length).fill('')
    wordsRef.current = nextWords
    typedRef.current = empty
    setWords(nextWords)
    setTypedWords(empty)
    setLoading(false)
  }, [])

  const restart = useCallback(() => {
    void loadTest()
  }, [loadTest])

  const configKey = `${config.mode}|${config.timeLimit}|${config.wordLimit}|${config.difficulty}|${config.punctuation}|${config.numbers}|${overrides?.key ?? ''}`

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
      const expected = target[current.length]
      const isCorrect = expected !== undefined && char === expected

      totalTypedRef.current += 1
      if (isCorrect) totalCorrectRef.current += 1
      else errorsRef.current += 1
      if (configRef.current.sound) {
        playClick(isCorrect ? 'key' : 'error', configRef.current.soundVolume)
      }

      const next = current + char
      const nextTyped = [...typedRef.current]
      nextTyped[idx] = next
      typedRef.current = nextTyped
      setTypedWords(nextTyped)

      const isLast = idx === wordsRef.current.length - 1
      if (configRef.current.mode !== 'time' && isLast && next.length >= target.length) {
        finish(performance.now())
      } else {
        forceRender((n) => n + 1)
      }
    },
    [finish, startClock]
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
    if (current === target) totalCorrectRef.current += 1
    else errorsRef.current += 1
    if (configRef.current.sound) playClick('space', configRef.current.soundVolume)

    const isLast = idx === wordsRef.current.length - 1
    if (isLast) {
      finish(performance.now())
      return
    }

    activeRef.current = idx + 1
    setActiveIndex(idx + 1)
    forceRender((n) => n + 1)
  }, [finish, startClock])

  const handleBackspace = useCallback(() => {
    if (statusRef.current === 'finished') return
    const idx = activeRef.current
    const current = typedRef.current[idx] ?? ''

    if (current.length > 0) {
      const nextTyped = [...typedRef.current]
      nextTyped[idx] = current.slice(0, -1)
      typedRef.current = nextTyped
      setTypedWords(nextTyped)
      if (configRef.current.sound) playClick('key', configRef.current.soundVolume)
    } else if (idx > 0) {
      activeRef.current = idx - 1
      setActiveIndex(idx - 1)
    }
    forceRender((n) => n + 1)
  }, [])

  useEffect(() => {
    if (!enabled) return
    const handler = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === 'Tab') {
        event.preventDefault()
        restart()
        return
      }
      if (event.key === 'Backspace') {
        event.preventDefault()
        handleBackspace()
        return
      }
      if (event.key === ' ') {
        event.preventDefault()
        handleSpace()
        return
      }
      if (event.key.length === 1) {
        event.preventDefault()
        handleChar(event.key)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [enabled, restart, handleBackspace, handleSpace, handleChar])

  useEffect(() => {
    if (status !== 'running') return
    const interval = window.setInterval(() => {
      const start = startRef.current
      if (!start) return
      const secs = (performance.now() - start) / 1000
      setElapsed(secs)
      forceRender((n) => n + 1)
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
      samplesRef.current = [...samplesRef.current, sample]
      setSamples(samplesRef.current)
    }, 1000)
    return () => window.clearInterval(interval)
  }, [status])

  const { wpm, rawWpm, accuracy } = useMemo(() => {
    const minutes = elapsed / 60
    if (minutes <= 0 || status === 'idle') {
      return { wpm: 0, rawWpm: 0, accuracy: 100 }
    }
    const typed = totalTypedRef.current
    const correct = totalCorrectRef.current
    return {
      wpm: Math.round(correct / 5 / minutes),
      rawWpm: Math.round(typed / 5 / minutes),
      accuracy: typed ? Math.round((correct / typed) * 1000) / 10 : 100
    }
  }, [elapsed, status, typedWords])

  const timeLeft = config.mode === 'time' ? Math.max(0, config.timeLimit - elapsed) : 0

  const progress = {
    done: Math.min(activeIndex, words.length),
    total: words.length
  }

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
    progress,
    result,
    samples,
    loading,
    restart
  }
}
