/**
 * Single DRY typing game engine hook shared by all 10 endless arcade games.
 *
 * Responsibilities:
 * - Fixed-clamped 60fps+ requestAnimationFrame loop (auto-pauses on blur)
 * - Unified keyboard capture (Enter/Space start, Esc pause, Tab restart, typing)
 * - Real-time WPM, accuracy, combo, multiplier, and wave calculation
 * - Synthesized key audio honoring user Settings
 * - Separate per-game high score storage
 * - Profile-avatar level progression across all games via LevelProgressContext
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLevelProgress } from '../context/LevelProgressContext'
import { useSettings } from '../context/SettingsContext'
import { playArcadeSfx, playClick, warmupAudio } from '../lib/sound'
import { evaluateArcadeLevelUnlock, getArcadeLevelRequirement } from './progression'
import {
  computeAccuracy,
  computeLiveWpm,
  computeMultiplier,
  computeWaveLevel,
  computeWordScore
} from './scoring'
import {
  getGameHighScore,
  persistGameScoreToDb,
  recordGameScore,
  syncGameScoresFromDb,
  toggleFavoriteGameInDb
} from './scores'
import type {
  ArcadeLevelRequirement,
  GameFeedbackEvent,
  GameHighScore,
  GameId,
  GameMetrics,
  GameStatus,
  LevelUnlockOutcome
} from './types'
import {
  createWordDispenser,
  getActiveTrainingPack,
  setActiveTrainingPack,
  type TrainingPackId,
  type WordPickOptions
} from './wordPool'

const PRINTABLE_RE = /^[\x20-\x7E]$/

export interface GameEngineActions {
  registerHit: () => void
  registerMiss: () => void
  completeWord: (word: string, bonusPoints?: number) => number
  loseLife: (amount?: number) => boolean
  endGame: () => void
  nextWord: (options?: WordPickOptions) => string
  getMetrics: () => GameMetrics
}

export interface UseGameEngineOptions {
  gameId: GameId
  initialLives?: number
  onStart?: (actions: GameEngineActions) => void
  onReset?: (actions: GameEngineActions) => void
  onTick?: (dt: number, actions: GameEngineActions) => void
  onKey: (char: string, actions: GameEngineActions) => void
  onSpecialKey?: (key: string, actions: GameEngineActions) => void
  onBackspace?: (actions: GameEngineActions) => void
}

export interface GameEngineController {
  status: GameStatus
  metrics: GameMetrics
  highScore: GameHighScore
  isNewBest: boolean
  isFavorite: boolean
  lastEvent: GameFeedbackEvent | null
  soundEnabled: boolean
  toggleSound: () => void
  toggleFavorite: () => void
  trainingPack: TrainingPackId
  setTrainingPack: (pack: TrainingPackId) => void
  activeRequirement: ArcadeLevelRequirement
  levelUnlock: LevelUnlockOutcome | null
  start: () => void
  pause: () => void
  resume: () => void
  togglePause: () => void
  restart: () => void
}

function createInitialMetrics(maxLives: number): GameMetrics {
  return {
    score: 0,
    combo: 0,
    maxCombo: 0,
    multiplier: 1,
    wordsCleared: 0,
    correctChars: 0,
    totalChars: 0,
    accuracy: 100,
    wpm: 0,
    elapsed: 0,
    lives: maxLives,
    maxLives,
    level: 1
  }
}

export function useGameEngine(options: UseGameEngineOptions): GameEngineController {
  const { gameId, initialLives = 3 } = options
  const { settings, update } = useSettings()
  const { currentLevel, remainingCount, recordAttempt } = useLevelProgress()

  const [status, setStatus] = useState<GameStatus>('idle')
  const [metrics, setMetrics] = useState<GameMetrics>(() => createInitialMetrics(initialLives))
  const [highScore, setHighScore] = useState<GameHighScore>(() => getGameHighScore(gameId))
  const [isNewBest, setIsNewBest] = useState(false)
  const [levelUnlock, setLevelUnlock] = useState<LevelUnlockOutcome | null>(null)
  const [lastEvent, setLastEvent] = useState<GameFeedbackEvent | null>(null)
  const [trainingPack, setTrainingPackState] = useState<TrainingPackId>(() =>
    getActiveTrainingPack()
  )
  const eventIdRef = useRef(1)

  const statusRef = useRef<GameStatus>('idle')
  const metricsRef = useRef<GameMetrics>(createInitialMetrics(initialLives))
  const optionsRef = useRef(options)
  optionsRef.current = options

  const levelRef = useRef({
    level: currentLevel.level,
    remainingCount,
    recordAttempt
  })
  levelRef.current = {
    level: currentLevel.level,
    remainingCount,
    recordAttempt
  }

  const soundRef = useRef({
    enabled: settings.sound,
    volume: settings.soundVolume,
    profile: settings.soundProfile
  })
  soundRef.current = {
    enabled: settings.sound,
    volume: settings.soundVolume,
    profile: settings.soundProfile
  }

  const dispenserRef = useRef(createWordDispenser(settings.difficulty, trainingPack))

  useEffect(() => {
    dispenserRef.current = createWordDispenser(settings.difficulty, trainingPack)
  }, [settings.difficulty, trainingPack])

  const setTrainingPack = useCallback((pack: TrainingPackId) => {
    setActiveTrainingPack(pack)
    setTrainingPackState(pack)
  }, [])

  useEffect(() => {
    setHighScore(getGameHighScore(gameId))
    void syncGameScoresFromDb().then((all) => setHighScore(all[gameId]))
  }, [gameId])

  const activeRequirement = useMemo(
    () => getArcadeLevelRequirement(currentLevel.level),
    [currentLevel.level]
  )

  const syncMetrics = useCallback(() => {
    const current = metricsRef.current
    current.accuracy = computeAccuracy(current.correctChars, current.totalChars)
    current.wpm = computeLiveWpm(current.correctChars, current.elapsed)
    current.multiplier = computeMultiplier(current.combo)
    current.level = computeWaveLevel(current.wordsCleared)
    setMetrics({ ...current })
  }, [])

  const emitEvent = useCallback((kind: GameFeedbackEvent['kind'], label?: string) => {
    setLastEvent({ id: eventIdRef.current++, kind, label })
  }, [])

  const triggerSound = useCallback((kind: 'key' | 'space' | 'error') => {
    const s = soundRef.current
    if (!s.enabled) return
    playClick(kind, s.volume, s.profile)
  }, [])

  const triggerArcadeSound = useCallback((kind: 'clear' | 'waveup' | 'damage', combo = 1) => {
    const s = soundRef.current
    if (!s.enabled) return
    playArcadeSfx(kind, s.volume, combo)
  }, [])

  const finishGame = useCallback(() => {
    if (statusRef.current === 'gameover') return
    statusRef.current = 'gameover'
    setStatus('gameover')
    syncMetrics()

    const snapshot = metricsRef.current
    const saved = recordGameScore(gameId, snapshot)
    setHighScore(saved.record)
    setIsNewBest(saved.isNewBest)
    void persistGameScoreToDb(gameId, snapshot)

    // Evaluate profile-avatar level unlock across all games
    const { level, remainingCount: left, recordAttempt: saveLevel } = levelRef.current
    if (left > 0) {
      const evaluation = evaluateArcadeLevelUnlock(level, snapshot)
      setLevelUnlock(evaluation)
      if (evaluation.unlocked) {
        void saveLevel({
          level,
          wpm: snapshot.wpm,
          accuracy: snapshot.accuracy,
          passed: true
        }).catch(() => undefined)
      }
    } else {
      setLevelUnlock(null)
    }
  }, [gameId, syncMetrics])

  const actions = useMemo<GameEngineActions>(
    () => ({
      registerHit: () => {
        const m = metricsRef.current
        m.correctChars += 1
        m.totalChars += 1
        triggerSound('key')
        syncMetrics()
      },
      registerMiss: () => {
        const m = metricsRef.current
        m.totalChars += 1
        m.combo = 0
        triggerSound('error')
        syncMetrics()
      },
      completeWord: (word: string, bonusPoints = 0) => {
        const m = metricsRef.current
        const prevLevel = m.level
        m.wordsCleared += 1
        m.combo += 1
        if (m.combo > m.maxCombo) m.maxCombo = m.combo
        const gained = computeWordScore(word.length, m.combo, bonusPoints)
        m.score += gained
        const nextLevel = computeWaveLevel(m.wordsCleared)
        syncMetrics()

        if (nextLevel > prevLevel) {
          triggerArcadeSound('waveup', m.combo)
          emitEvent('waveup', `Wave ${nextLevel}`)
        } else if (m.combo > 0 && m.combo % 10 === 0) {
          triggerArcadeSound('clear', m.combo)
          emitEvent('milestone', `${m.combo}× Streak · ${m.multiplier}×`)
        } else {
          triggerArcadeSound('clear', m.combo)
          emitEvent('clear', `+${gained}`)
        }
        return gained
      },
      loseLife: (amount = 1) => {
        const m = metricsRef.current
        m.lives = Math.max(0, m.lives - amount)
        m.combo = 0
        triggerArcadeSound('damage')
        emitEvent('damage')
        syncMetrics()
        if (m.lives <= 0) {
          finishGame()
          return true
        }
        return false
      },
      endGame: () => {
        finishGame()
      },
      nextWord: (pickOptions?: WordPickOptions) => dispenserRef.current.next(pickOptions),
      getMetrics: () => metricsRef.current
    }),
    [emitEvent, finishGame, syncMetrics, triggerArcadeSound, triggerSound]
  )

  const resetState = useCallback(() => {
    dispenserRef.current.reset()
    metricsRef.current = createInitialMetrics(initialLives)
    setMetrics({ ...metricsRef.current })
    setIsNewBest(false)
    setLevelUnlock(null)
    setLastEvent(null)
    optionsRef.current.onReset?.(actions)
  }, [actions, initialLives])

  const start = useCallback(() => {
    warmupAudio()
    resetState()
    statusRef.current = 'playing'
    setStatus('playing')
    optionsRef.current.onStart?.(actions)
  }, [actions, resetState])

  const pause = useCallback(() => {
    if (statusRef.current !== 'playing') return
    statusRef.current = 'paused'
    setStatus('paused')
  }, [])

  const resume = useCallback(() => {
    if (statusRef.current !== 'paused') return
    statusRef.current = 'playing'
    setStatus('playing')
  }, [])

  const togglePause = useCallback(() => {
    if (statusRef.current === 'playing') pause()
    else if (statusRef.current === 'paused') resume()
  }, [pause, resume])

  const restart = useCallback(() => {
    start()
  }, [start])

  const toggleFavorite = useCallback(() => {
    void toggleFavoriteGameInDb(gameId).then((updated) => {
      setHighScore(updated)
    })
  }, [gameId])

  const toggleSound = useCallback(() => {
    update({ sound: !soundRef.current.enabled })
  }, [update])

  // High-performance clamped RAF loop while playing
  useEffect(() => {
    if (status !== 'playing') return
    let rafId = 0
    let lastTime = performance.now()
    let hudAccumulator = 0

    const loop = (now: number) => {
      if (statusRef.current !== 'playing') return
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000))
      lastTime = now

      metricsRef.current.elapsed += dt
      hudAccumulator += dt
      optionsRef.current.onTick?.(dt, actions)

      if (hudAccumulator >= 0.2 && statusRef.current === 'playing') {
        hudAccumulator = 0
        syncMetrics()
      }

      if (statusRef.current === 'playing') {
        rafId = window.requestAnimationFrame(loop)
      }
    }

    rafId = window.requestAnimationFrame(loop)
    return () => window.cancelAnimationFrame(rafId)
  }, [status, actions, syncMetrics])

  // Auto-pause when the window loses focus mid-run
  useEffect(() => {
    const onBlur = () => {
      if (statusRef.current === 'playing') pause()
    }
    window.addEventListener('blur', onBlur)
    return () => window.removeEventListener('blur', onBlur)
  }, [pause])

  // Unified keyboard handler for all games
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return

      const currentStatus = statusRef.current

      if (event.key === 'Escape') {
        if (currentStatus === 'playing' || currentStatus === 'paused') {
          event.preventDefault()
          togglePause()
        }
        return
      }

      if (event.key === 'Tab') {
        if (currentStatus !== 'idle') {
          event.preventDefault()
          restart()
        }
        return
      }

      if (currentStatus === 'idle' || currentStatus === 'gameover') {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          start()
        }
        return
      }

      if (currentStatus !== 'playing') return

      if (event.key === 'Backspace') {
        event.preventDefault()
        optionsRef.current.onBackspace?.(actions)
        return
      }

      if (
        event.key === 'ArrowUp' ||
        event.key === 'ArrowDown' ||
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowRight'
      ) {
        if (optionsRef.current.onSpecialKey) {
          event.preventDefault()
          triggerSound('key')
          optionsRef.current.onSpecialKey(event.key, actions)
        }
        return
      }

      if (event.key.length === 1 && PRINTABLE_RE.test(event.key)) {
        event.preventDefault()
        if (event.key === ' ') triggerSound('space')
        optionsRef.current.onKey(event.key.toLowerCase(), actions)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [actions, restart, start, togglePause, triggerSound])

  return {
    status,
    metrics,
    highScore,
    isNewBest,
    isFavorite: highScore.isFavorite,
    lastEvent,
    soundEnabled: settings.sound,
    toggleSound,
    toggleFavorite,
    trainingPack,
    setTrainingPack,
    activeRequirement,
    levelUnlock,
    start,
    pause,
    resume,
    togglePause,
    restart
  }
}
