/**
 * useEngine Hook
 *
 * Core typing game state machine and telemetry pipeline.
 * Manages typing state, word generation, input handling, timing, results calculation, and caret positioning.
 *
 * @param {string} testMode - Test mode: 'time' or 'words'
 * @param {number} testLimit - Test limit (seconds for time mode, word count for words mode)
 * @returns {Object} Engine state and actions
 * @returns {string[]} returns.words - Array of words to type
 * @returns {string} returns.userInput - Current user input
 * @returns {number|null} returns.startTime - Test start timestamp
 * @returns {boolean} returns.isFinished - Whether the test is finished
 * @returns {boolean} returns.isReplaying - Whether replay is active
 * @returns {Object} returns.results - Test results {wpm, rawWpm, accuracy, errors}
 * @returns {Array} returns.keystrokes - Keystroke history
 * @returns {Array} returns.testHistory - Test history array
 * @returns {Object} returns.caretPos - Caret position {left, top}
 * @returns {number} returns.pb - Personal best WPM
 * @returns {Array} returns.telemetry - Telemetry data array
 * @returns {React.RefObject} returns.wordContainerRef - Ref to word container
 * @returns {React.RefObject} returns.inputRef - Ref to hidden input
 * @returns {Function} returns.resetGame - Function to reset the game
 * @returns {Function} returns.handleInput - Function to handle input changes
 * @returns {Function} returns.runReplay - Function to run replay
 * @returns {Function} returns.clearAllData - Function to clear all data
 * @returns {number} returns.timeLeft - Remaining time (for time mode)
 * @returns {number} returns.elapsedTime - Elapsed time (for words mode)
 *
 * @example
 * ```jsx
 * const engine = useEngine('words', 25)
 * // Use engine.words, engine.userInput, engine.handleInput, etc.
 * ```
 */
import { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react'
import { generateWords } from '../utils/words'
import { soundEngine } from '../utils/SoundEngine'
import { useGhostRacing } from '../hooks/useGhostRacing'
import { useSettings } from '../contexts/SettingsContext'
import { useTypingCore } from './hooks/useTypingCore'
import { useGameTimer } from './hooks/useGameTimer'
import { useTelemetry } from './hooks/useTelemetry'
import { useTestSession } from './hooks/useTestSession'

export function useEngine(testMode, testLimit, activeTab) {
  // --- 1. SETTINGS & CONTEXT ---
  const {
    isGhostEnabled,
    setIsGhostEnabled,
    ghostSpeed,
    setGhostSpeed,
    isSoundEnabled,
    setIsSoundEnabled,
    isHallEffect,
    setIsHallEffect,
    soundProfile,
    setSoundProfile,
    soundVolume,
    setSoundVolume,
    correctWordSound,
    setCorrectWordSound,
    isKeyboardOverlayEnabled,
    setIsKeyboardOverlayEnabled,
    isBurstGaugeEnabled,
    setIsBurstGaugeEnabled,
    isOvertakeFlashEnabled,
    setIsOvertakeFlashEnabled,
    isCenteredScrolling,
    hasPunctuation,
    hasNumbers,
    hasCaps,
    isSentenceMode,
    difficulty,
    caretStyle,
    isFireCaretEnabled,
    isSettingsLoaded
  } = useSettings()

  const [isLoading, setIsLoading] = useState(!isSettingsLoaded)
  const [activeLineTop, setActiveLineTop] = useState(0)
  const [resetSignal, setResetSignal] = useState(0)
  const [wordSetId, setWordSetId] = useState(Date.now())
  const [words, setWords] = useState([])

  // --- 2. SUB-HOOKS ---
  const {
    userInput,
    caretPos,
    setCaretPos,
    handleUserInput,
    keystrokesRef,
    inputRef,
    caretRef,
    latestUserInputRef,
    resetTyping,
    keyLatenciesRef // Expose this
  } = useTypingCore()

  const {
    startTime,
    startTimeRef,
    timeLeft,
    elapsedTime,
    isPaused,
    isManuallyPaused,
    stopTimer,
    startTimer,
    pauseGame,
    resumeGame,
    resetTimer,
    pauseStartTimeRef
  } = useGameTimer(testMode, testLimit)

  const { telemetry, updateTelemetry, finalizeTelemetry, resetTelemetry } = useTelemetry()

  const {
    isFinished,
    setIsFinished,
    results,
    pb,
    testHistory,
    calculateResults,
    saveResults,
    clearAllData,
    resetSession,
    isStoreLoaded
  } = useTestSession(testMode, testLimit)

  // --- 3. REFS (Local) ---
  const replayTimeoutRef = useRef(null)
  const wordContainerRef = useRef(null)
  const typingTimeoutRef = useRef(null)
  const resetOverridesRef = useRef(null)
  const lastLineTop = useRef(-1)
  const wordsRef = useRef([])
  const [isTyping, setIsTyping] = useState(false)
  const [isReplaying, setIsReplaying] = useState(false)

  // --- 4. EFFECTS & LOGIC ---

  // Sync words ref
  useEffect(() => {
    wordsRef.current = words
  }, [words])

  // Sound Engine Sync
  useEffect(() => {
    soundEngine.setProfile(soundProfile)
    soundEngine.setHallEffect(isHallEffect)
    soundEngine.setMasterVolume(soundVolume !== undefined ? soundVolume : 0.6)
    soundEngine.setCorrectSound(correctWordSound)
  }, [soundProfile, isHallEffect, soundVolume, correctWordSound])

  // Sound Engine Warmup
  useEffect(() => {
    const handleInteract = () => {
      if (isSoundEnabled) soundEngine.warmUp()
    }
    window.addEventListener('click', handleInteract)
    window.addEventListener('keydown', handleInteract)
    return () => {
      window.removeEventListener('click', handleInteract)
      window.removeEventListener('keydown', handleInteract)
    }
  }, [isSoundEnabled])

  // Ghost Racing
  const ghostPos = useGhostRacing(
    isGhostEnabled,
    !!startTime && !isFinished,
    isFinished,
    startTime,
    pb,
    ghostSpeed,
    words,
    wordContainerRef,
    latestUserInputRef
  )

  // -- Helpers --
  const resetGame = useCallback((overrides = null) => {
    const isEvent = overrides && (overrides.nativeEvent || overrides instanceof Event)
    const manualData = isEvent || !overrides ? {} : overrides
    resetOverridesRef.current = manualData
    setResetSignal((prev) => prev + 1)
  }, [])

  // -- Finisher --
  const finishTest = useCallback(
    async (finalInput, endTime) => {
      stopTimer()
      const finalStartTime = startTimeRef.current || startTime

      // Safety check
      if (!finalStartTime || endTime <= finalStartTime) {
        setIsFinished(true)
        return
      }

      const durationSeconds = (endTime - finalStartTime) / 1000

      // Final telemetry update
      updateTelemetry(durationSeconds, null, null) // ensure last point
      finalizeTelemetry()

      // Calculate Results
      const rawRes = calculateResults(finalInput, wordsRef.current.join(' '), durationSeconds)
      rawRes.keyLatencies = { ...keyLatenciesRef.current }
      await saveResults(rawRes)

      startTimeRef.current = null
    },
    [stopTimer, startTime, updateTelemetry, finalizeTelemetry, calculateResults, saveResults]
  )

  // -- RESET EFFECT (The Big One) --
  useEffect(() => {
    if (!isSettingsLoaded) return

    const overrides = resetOverridesRef.current
    const isManual = overrides !== null
    const isInactive = !startTimeRef.current || isFinished
    const hasNotStarted = userInput === ''

    if (!isManual && !isInactive && !hasNotStarted) return

    // Cleanup
    stopTimer()
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)

    // Config
    const s = {
      testMode,
      testLimit,
      hasPunctuation,
      hasNumbers,
      hasCaps,
      isSentenceMode,
      difficulty,
      ...(overrides || {})
    }

    let wordCount = s.testMode === 'words' ? s.testLimit : 100
    let ignore = false

    const fetchWords = async () => {
      const newWords =
        s.words ||
        (await generateWords(wordCount, {
          testLimit: wordCount,
          hasPunctuation: s.hasPunctuation,
          hasNumbers: s.hasNumbers,
          hasCaps: s.hasCaps,
          isSentenceMode: s.isSentenceMode,
          difficulty: s.difficulty
        }))

      if (!ignore) {
        setWords([...newWords])
        setWordSetId(Date.now())
        setIsLoading(false)
      }
    }

    // Reset Hooks
    resetTyping()
    resetTimer()
    resetTelemetry()
    resetSession()

    setIsReplaying(false)
    setIsTyping(false)
    lastLineTop.current = -1

    if (wordContainerRef.current) {
      wordContainerRef.current.scrollTo({ top: 0, behavior: 'instant' })
    }

    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.value = ''
        inputRef.current.focus()
      }
    })

    setIsLoading(true)
    fetchWords()
    resetOverridesRef.current = null

    return () => {
      ignore = true
    }
  }, [resetSignal, isSettingsLoaded])

  // -- AUTO RESET on mode change --
  useEffect(() => {
    if (!isSettingsLoaded) return
    if (startTimeRef.current !== null) return
    if (userInput !== '') return
    if (isFinished || isReplaying) return
    resetGame()
  }, [testMode, hasPunctuation, hasNumbers, hasCaps, isSentenceMode, difficulty])

  // -- WORD MAP for perf --
  const wordMap = useMemo(() => {
    const cleanWords = words.map((w) => w.replace(/[\r\n]/g, ''))
    const targetText = cleanWords.join(' ')
    const wordsArrayTokenized = targetText.split(' ')

    const map = {}
    let currentPos = 0
    for (let i = 0; i < wordsArrayTokenized.length; i++) {
      const w = wordsArrayTokenized[i]
      const start = currentPos
      const end = start + w.length
      const nextWordStart = i < wordsArrayTokenized.length - 1 ? end + 1 : end + 1

      const info = { index: i, start, end, word: w }
      for (let p = start; p < nextWordStart; p++) map[p] = info
      currentPos = nextWordStart
    }
    return { map, targetText, wordsArray: wordsArrayTokenized }
  }, [words])

  // -- INPUT HANDLER --
  const handleInput = useCallback(
    (e) => {
      const value = e.target.value
      // We still update local ref in useTypingCore via handleUserInput
      // But we need to do logic here
      if (isFinished || isReplaying || isPaused) return

      /* TIME MODE SOFT FINISH CHECK */
      const isTimeUp = testMode === 'time' && timeLeft === 0
      if (isTimeUp) {
        const lastChar = value[value.length - 1]
        const isWordComplete = lastChar === ' '
        const totalRequired = words.join(' ').length
        const isAllTyped = value.length >= totalRequired
        if (isWordComplete || isAllTyped) {
          handleUserInput(value)
          finishTest(value, performance.now())
          return
        }
      }

      // Sound
      if (isSoundEnabled) {
        const lastChar = value[value.length - 1]
        soundEngine.playKeySound(lastChar === ' ' ? 'space' : 'key')
      }

      // Typing State
      setIsTyping(true)
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
      typingTimeoutRef.current = setTimeout(() => setIsTyping(false), 500)

      // START GAME
      const now = performance.now()
      if (!startTime) {
        startTimer((el) => {
          // On tick
          // We need currentWpm here for telemetry tick
          // This is tricky because we need the *latest* input.
          // We'll rely on latestUserInputRef from typingCore
          const currentInput = latestUserInputRef.current
          const targetText = wordsRef.current.join(' ')
          const durationMin = el / 60
          if (durationMin > 0) {
            // rough calc for live telemetry
            let correct = 0
            const len = Math.min(currentInput.length, targetText.length)
            for (let i = 0; i < len; i++) {
              if (currentInput[i] === targetText[i]) correct++
            }
            const wpm = Math.round(correct / 5 / durationMin)
            const raw = Math.round(currentInput.length / 5 / durationMin)
            updateTelemetry(el, wpm, raw)
          }
        })
        // Initial point
        updateTelemetry(0.001, 0, 0)
      }

      /* CORE TYPING LOGIC (Backspace & Space) */
      let finalValue = value
      const nativeEvent = e.nativeEvent
      const isBackspace =
        (nativeEvent && nativeEvent.inputType === 'deleteContentBackward') ||
        value.length < latestUserInputRef.current.length
      const lastChar = value[value.length - 1]
      const getWordInfo = (pos) => wordMap.map[pos] || null
      const { targetText, wordsArray } = wordMap

      // Backspace Jump
      if (isBackspace) {
        const oldPos = latestUserInputRef.current.length
        const info = getWordInfo(oldPos)
        if (info && oldPos === info.start && info.index > 0) {
          const prevIdx = info.index - 1
          const prevWord = wordsArray[prevIdx]
          let prevStart = 0
          for (let k = 0; k < prevIdx; k++) prevStart += wordsArray[k].length + 1

          const typedIncludingPadding = latestUserInputRef.current.slice(prevStart, info.start - 1)
          const typedClean = typedIncludingPadding.trimEnd()

          let firstErrorOffset = -1
          const maxCompare = Math.max(typedClean.length, prevWord.length)
          for (let j = 0; j < maxCompare; j++) {
            if (typedClean[j] !== prevWord[j]) {
              firstErrorOffset = j
              break
            }
          }

          if (firstErrorOffset !== -1 || typedIncludingPadding.length > prevWord.length) {
            const errorIdx = firstErrorOffset === -1 ? prevWord.length : firstErrorOffset
            const jumpToPos = prevStart + errorIdx + 1
            finalValue = latestUserInputRef.current.slice(
              0,
              Math.min(latestUserInputRef.current.length, jumpToPos)
            )

            if (inputRef.current) {
              inputRef.current.value = finalValue
              requestAnimationFrame(() => inputRef.current.setSelectionRange(jumpToPos, jumpToPos))
            }
          }
        }
      }

      // Space Skip
      if (!isBackspace && lastChar === ' ') {
        const info = getWordInfo(latestUserInputRef.current.length)
        if (info) {
          const wordTyped = value.slice(info.start, latestUserInputRef.current.length)
          const targetWord = info.word
          const isCorrect = wordTyped.trim() === targetWord

          if (wordTyped.length > 0 && !isCorrect) {
            const nextWordStart = info.end + 1
            if (nextWordStart <= targetText.length) {
              const padded = wordTyped.slice(0, targetWord.length).padEnd(targetWord.length, ' ')
              finalValue = latestUserInputRef.current.slice(0, info.start) + padded + ' '
              if (inputRef.current) inputRef.current.value = finalValue
            }
          } else if (isCorrect) {
            soundEngine.playWordCompleteSound()
          }
        }
      }

      // History & Finish Check
      keystrokesRef.current.push({ value: finalValue, timestamp: now })

      // Calculate Latency (Heatmap data)
      if (!isBackspace) {
        // Simple logic: if new length > old length, new char was added
        const charTyped = finalValue.slice(-1)
        // If it's not the start of the test
        if (charTyped && keystrokesRef.current.length > 1) {
          const prev = keystrokesRef.current[keystrokesRef.current.length - 2]
          const diff = now - prev.timestamp
          // Filter pauses > 2s to not skew averages
          if (diff < 2000) {
            if (!keyLatenciesRef.current[charTyped]) keyLatenciesRef.current[charTyped] = []
            keyLatenciesRef.current[charTyped].push(diff)
          }
        }
      }

      handleUserInput(finalValue) // Update state

      const totalRequired = words.join(' ').length
      if (finalValue.length >= totalRequired) {
        finishTest(finalValue, now)
      }
    },
    [
      isFinished,
      isReplaying,
      isPaused,
      timeLeft,
      testMode,
      isSoundEnabled,
      startTime,
      wordMap,
      handleUserInput,
      finishTest,
      startTimer,
      updateTelemetry
    ]
  )

  // -- REPLAY LOGIC --
  const skipReplay = useCallback(() => {
    if (!isReplaying) return
    if (replayTimeoutRef.current) clearTimeout(replayTimeoutRef.current)
    setIsReplaying(false)
    setIsFinished(true)
    if (keystrokesRef.current.length > 0) {
      handleUserInput(keystrokesRef.current[keystrokesRef.current.length - 1].value)
    }
  }, [isReplaying, handleUserInput, setIsFinished])

  const runReplay = useCallback(() => {
    if (keystrokesRef.current.length === 0) return
    stopTimer()
    setIsReplaying(true)
    handleUserInput('')
    setIsFinished(false)

    let i = 0
    const playNext = () => {
      const k = keystrokesRef.current
      if (i >= k.length) {
        setIsReplaying(false)
        setIsFinished(true)
        return
      }
      const val = k[i].value
      const prevVal = i > 0 ? k[i - 1].value : ''
      handleUserInput(val)

      if (isSoundEnabled) {
        if (val.length < prevVal.length) soundEngine.playKeySound('backspace')
        else if (val.endsWith(' ')) soundEngine.playKeySound('space')
        else soundEngine.playKeySound('key')
      }

      if (i < k.length - 1) {
        const delay = k[i + 1].timestamp - k[i].timestamp
        i++
        replayTimeoutRef.current = setTimeout(playNext, Math.min(delay, 500))
      } else {
        replayTimeoutRef.current = setTimeout(() => {
          setIsReplaying(false)
          setIsFinished(true)
        }, 500)
      }
    }
    playNext()
  }, [stopTimer, isSoundEnabled, handleUserInput, setIsFinished])

  // -- KEYBOARD SHORTCUTS --
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (activeTab !== 'typing') return
      const active = document.activeElement
      const isInput = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')

      // Replay Skip
      if (isReplaying && ['Escape', 'Enter', 'Tab'].includes(e.key)) {
        e.preventDefault()
        e.stopPropagation()
        skipReplay()
        return
      }
      // Tab Restart
      if (e.key === 'Tab') {
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
        if (isInput && active !== inputRef.current) return
        e.preventDefault()
        e.stopPropagation()
        resetGame({})
        return
      }
      // Result Shortcuts
      if (isFinished && !isReplaying && ['Enter', 'Escape'].includes(e.key)) {
        e.preventDefault()
        e.stopPropagation()
        resetGame({})
        return
      }
    }
    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [resetGame, isReplaying, isFinished, skipReplay, activeTab])

  // -- CARET LOGIC (Visuals) --
  useLayoutEffect(() => {
    if (isFinished) return
    if (!wordContainerRef.current) return

    const container = wordContainerRef.current
    let retryCount = 0
    let retryTimer

    const updateCaret = () => {
      const charIndex = userInput.length
      const target = document.getElementById(`char-${charIndex}`)

      if (target && container && target.getBoundingClientRect().width > 0) {
        const containerRect = container.getBoundingClientRect()
        const wordWrapper = container.querySelector('.word-wrapper')
        const targetRect = target.getBoundingClientRect()
        if (!wordWrapper) return
        const wordWrapperRect = wordWrapper.getBoundingClientRect()

        const left = targetRect.left - containerRect.left + container.scrollLeft
        const top_abs = targetRect.top - containerRect.top + container.scrollTop
        const top_rel = targetRect.top - wordWrapperRect.top

        const h = targetRect.height * 0.92
        const caretY = top_abs + (targetRect.height - h) * 0.8
        const roundedTop = Math.round(top_rel)

        setCaretPos({
          left: Math.round(left),
          top: Math.round(caretY) - 1,
          height: Math.round(h) + 2,
          width: caretStyle === 'block' ? 7 : 2
        })

        if (Math.abs(roundedTop - activeLineTop) > 20) {
          setActiveLineTop(roundedTop)
          const containerScrollTop = Math.round(top_abs)
          if (isCenteredScrolling) {
            const targetScroll =
              containerScrollTop - container.clientHeight / 2 + targetRect.height / 2
            container.scrollTo({ top: targetScroll, behavior: 'auto' })
          } else {
            container.scrollTo({
              top: containerScrollTop - container.clientHeight * 0.4,
              behavior: 'auto'
            })
          }
        }
      } else if (retryCount < 60) {
        retryCount++
        retryTimer = setTimeout(updateCaret, 16)
      }
    }
    updateCaret()
    return () => clearTimeout(retryTimer)
  }, [userInput, isFinished, words, caretStyle, isFireCaretEnabled, isCenteredScrolling])

  // -- LIVE METRICS --
  const liveWpm = useMemo(() => {
    if (!startTime || isFinished || isReplaying) return results.wpm
    const now =
      isPaused && pauseStartTimeRef.current ? pauseStartTimeRef.current : performance.now()
    const diff = (now - startTime) / 60000
    if (diff < 0.008) return 0
    return Math.round(userInput.length / 5 / diff)
  }, [userInput, startTime, isFinished, isReplaying, isPaused, results.wpm])

  const wordProgress = useMemo(() => {
    if (testMode !== 'words' && testMode !== 'time') return null
    let typed = 0
    let charCount = 0
    for (let i = 0; i < words.length; i++) {
      const word = words[i]
      const isLastWord = i === words.length - 1
      const requiredLen = charCount + word.length + (isLastWord ? 0 : 1)
      if (userInput.length >= requiredLen) {
        typed++
        charCount += word.length + 1
      } else {
        break
      }
    }
    return { typed, total: words.length, remaining: Math.max(0, words.length - typed) }
  }, [userInput, words, testMode])

  return useMemo(
    () => ({
      words,
      userInput,
      startTime,
      isFinished,
      isReplaying,
      results,
      caretRef,
      wordContainerRef,
      inputRef,
      timeLeft,
      elapsedTime,
      resetGame,
      handleInput,
      runReplay,
      skipReplay,
      liveWpm,
      pb,
      isSoundEnabled,
      setIsSoundEnabled,
      soundProfile,
      setSoundProfile,
      soundVolume,
      setSoundVolume,
      correctWordSound,
      setCorrectWordSound,
      isKeyboardOverlayEnabled,
      setIsKeyboardOverlayEnabled,
      isBurstGaugeEnabled,
      setIsBurstGaugeEnabled,
      isOvertakeFlashEnabled,
      setIsOvertakeFlashEnabled,
      isHallEffect,
      setIsHallEffect,
      telemetry,
      isGhostEnabled,
      setIsGhostEnabled,
      ghostPos,
      ghostSpeed,
      setGhostSpeed,
      isTyping,
      testHistory,
      clearAllData,
      wordProgress,
      isLoading,
      activeLineTop,
      caretPos,
      isPaused,
      isManuallyPaused,
      pauseGame,
      resumeGame,
      keyLatenciesRef,
      pauseStartTimeRef,
      wordSetId
    }),
    [
      words,
      userInput,
      startTime,
      isFinished,
      isReplaying,
      results,
      timeLeft,
      elapsedTime,
      resetGame,
      handleInput,
      runReplay,
      skipReplay,
      liveWpm,
      pb,
      isSoundEnabled,
      soundProfile,
      soundVolume,
      isKeyboardOverlayEnabled,
      isBurstGaugeEnabled,
      isOvertakeFlashEnabled,
      isHallEffect,
      telemetry,
      isGhostEnabled,
      ghostPos,
      isTyping,
      testHistory,
      ghostSpeed,
      wordProgress,
      isLoading,
      activeLineTop,
      caretPos,
      isPaused,
      isManuallyPaused,
      pauseGame,
      resumeGame,
      pauseStartTimeRef,
      wordSetId
    ]
  )
}
