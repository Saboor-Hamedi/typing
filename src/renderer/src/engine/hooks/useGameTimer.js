import { useState, useRef, useCallback } from 'react'
import { createCountdownTimer, createElapsedTimer } from '../../utils/timer'

export function useGameTimer(testMode, testLimit) {
  const [startTime, setStartTime] = useState(null)
  const [timeLeft, setTimeLeft] = useState(testLimit)
  const [elapsedTime, setElapsedTime] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [isManuallyPaused, setIsManuallyPaused] = useState(false)

  const startTimeRef = useRef(null)
  const pauseStartTimeRef = useRef(null)
  const timerRef = useRef(null)
  const countdownTimerRef = useRef(null)
  const elapsedTimerRef = useRef(null)

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (countdownTimerRef.current) {
      countdownTimerRef.current.stop()
      countdownTimerRef.current = null
    }
    if (elapsedTimerRef.current) {
      elapsedTimerRef.current.stop()
      elapsedTimerRef.current = null
    }
    setIsPaused(false)
    setIsManuallyPaused(false)
    pauseStartTimeRef.current = null
  }, [])

  const startTimer = useCallback(
    (onTick) => {
      const now = performance.now()
      setStartTime(now)
      startTimeRef.current = now

      elapsedTimerRef.current = createElapsedTimer((el) => {
        setElapsedTime(el)
        if (onTick) onTick(el)
        if (testMode === 'time') {
          setTimeLeft(Math.max(0, testLimit - el))
        }
      })
      elapsedTimerRef.current.start()
    },
    [testMode, testLimit]
  )

  const pauseGame = useCallback(
    (manual = false, isFinished = false) => {
      if (!startTimeRef.current || isFinished || isPaused) {
        if (manual && !isFinished) setIsManuallyPaused(true)
        return
      }

      setIsPaused(true)
      if (manual) setIsManuallyPaused(true)
      pauseStartTimeRef.current = performance.now()

      if (countdownTimerRef.current) countdownTimerRef.current.pause()
      if (elapsedTimerRef.current) elapsedTimerRef.current.pause()
    },
    [isPaused]
  )

  const resumeGame = useCallback(() => {
    if (!isPaused || !pauseStartTimeRef.current) {
      setIsManuallyPaused(false)
      return
    }

    const pauseDuration = performance.now() - pauseStartTimeRef.current
    if (startTimeRef.current) startTimeRef.current += pauseDuration
    setStartTime((prev) => (prev ? prev + pauseDuration : prev))

    setIsPaused(false)
    setIsManuallyPaused(false)
    pauseStartTimeRef.current = null

    if (countdownTimerRef.current) countdownTimerRef.current.resume()
    if (elapsedTimerRef.current) elapsedTimerRef.current.resume()
  }, [isPaused])

  const resetTimer = useCallback(() => {
    stopTimer()
    setStartTime(null)
    startTimeRef.current = null
    setTimeLeft(testLimit)
    setElapsedTime(0)
    setIsPaused(false)
    setIsManuallyPaused(false)
  }, [testLimit, stopTimer])

  return {
    startTime,
    startTimeRef,
    timeLeft,
    elapsedTime,
    isPaused,
    isManuallyPaused,
    pauseStartTimeRef,
    stopTimer,
    startTimer,
    pauseGame,
    resumeGame,
    resetTimer
  }
}
