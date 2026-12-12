/**
 * TypingEngine Component
 *
 * Interactive typing surface that renders words/letters, caret(s), captures input, and shows results.
 */
import React, {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  useLayoutEffect,
  useCallback
} from 'react'
import ReactDOM, { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useSettings } from '../contexts/SettingsContext'
import { UI } from '../constants'
import { FastForward, Edit2, Ghost as GhostIcon, Copy, Check, Pause } from 'lucide-react'
import ResultsView from '../components/Results/ResultsView'
import { Loader, FocusOverlay } from '../components/Common'
import BurstGauge from '../components/Effects/BurstGauge'
import VirtualKeyboard from '../components/Typing/VirtualKeyboard'
import './TypingEngine.css'

/**
 * Letter Component
 */
const Letter = memo(
  ({ char, status, active, id, isKineticEnabled }) => {
    return (
      <span
        id={id}
        className={`letter ${status || ''} ${active ? 'active' : ''} ${isKineticEnabled && status === 'correct' ? 'kinetic' : ''}`}
      >
        {char}
      </span>
    )
  },
  (prev, next) => {
    // Custom equality check for performance
    return (
      prev.status === next.status &&
      prev.active === next.active &&
      prev.char === next.char &&
      prev.isKineticEnabled === next.isKineticEnabled
    )
  }
)
Letter.displayName = 'Letter'

/**
 * Performant Caret Component
 * Separated to avoid TypingEngine re-renders for every coordinate update
 */
const Caret = memo(
  ({
    pos,
    isTyping,
    smoothCaretEnabled,
    shouldSnap,
    caretStyle,
    isFireCaretEnabled,
    isLoading,
    isInputFocused,
    isPaused,
    isManuallyPaused,
    innerRef
  }) => {
    if (!pos) return null

    return (
      <div
        ref={innerRef}
        className={`caret blinking ${isTyping ? 'typing' : ''} ${smoothCaretEnabled ? 'smooth' : ''} ${shouldSnap ? 'snap' : ''} style-${caretStyle} ${isFireCaretEnabled ? 'style-fire' : ''}`}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          zIndex: 10,
          mixBlendMode: caretStyle === 'block' ? 'exclusion' : 'normal',
          borderRadius: caretStyle === 'block' ? '2px' : '1px',
          width: pos.width || (caretStyle === 'block' ? 7 : 2),
          height: pos.height || '1.2em',
          transform: `translate3d(${pos.left || 0}px, ${pos.top || 0}px, 0)${isTyping && smoothCaretEnabled ? ' scaleX(1.1)' : ''}`,
          opacity: isLoading || !isInputFocused || isPaused || isManuallyPaused ? 0 : 1
        }}
      />
    )
  }
)
Caret.displayName = 'Caret'

const Word = memo(
  ({
    word,
    chunk,
    isCurrent,
    startIndex,
    isErrorFeedbackEnabled,
    isErrorUnderlineEnabled,
    isKineticEnabled,
    activeLineTop
  }) => {
    const wordRef = useRef(null)
    // Word dimming logic:
    // - Past words (above current line): Dimmed
    // - Current/Future words: Bright
    const [isDimmed, setIsDimmed] = useState(false)

    // Memoize letter map creation to simply splitting only when word changes
    const letters = useMemo(() => word.split(''), [word])

    useLayoutEffect(() => {
      if (wordRef.current && activeLineTop !== undefined) {
        const myTop = wordRef.current.offsetTop
        // ONLY dim if word is significantly ABOVE the active line (past words)
        // This prevents the "typing into the dark" feeling
        const shouldDim = myTop < activeLineTop - 10

        if (isDimmed !== shouldDim) {
          setIsDimmed(shouldDim)
        }
      }
    }, [activeLineTop, isDimmed])

    // Check if the word has any errors for underlining
    const hasErrors = useMemo(() => {
      for (let i = 0; i < chunk.length; i++) {
        if (i < word.length && chunk[i] !== word[i]) return true
      }
      return false
    }, [chunk, word])

    return (
      <div
        ref={wordRef}
        className={`word ${isCurrent ? 'current' : ''} ${isDimmed ? 'dimmed' : ''}`}
      >
        <div
          className={`word-inner ${isErrorUnderlineEnabled && hasErrors ? 'error-underline' : ''}`}
        >
          {letters.map((letter, i) => {
            const charIndex = startIndex + i
            let status = ''
            if (i < chunk.length) {
              status = chunk[i] === letter ? 'correct' : 'incorrect'
            }
            const isActive = isCurrent && chunk.length === i

            return (
              <Letter
                key={charIndex}
                id={`char-${charIndex}`}
                char={letter}
                status={status}
                active={isActive}
                isKineticEnabled={isKineticEnabled}
              />
            )
          })}
        </div>
        <Letter
          id={`char-${startIndex + word.length}`}
          char={' '}
          status={
            chunk.length > word.length ? (chunk[word.length] === ' ' ? 'correct' : 'incorrect') : ''
          }
          active={isCurrent && chunk.length === word.length}
          isKineticEnabled={isKineticEnabled}
        />
      </div>
    )
  },
  (prev, next) => {
    // 1. Word text or position changed (Critical for resets/updates)
    if (prev.word !== next.word || prev.startIndex !== next.startIndex) return false

    // 2. This word IS or WAS current (status/caret position)
    if (prev.isCurrent !== next.isCurrent) return false

    // 3. The input chunk for this word changed
    if (prev.chunk !== next.chunk) return false

    // 4. Settings changed
    if (
      prev.isKineticEnabled !== next.isKineticEnabled ||
      prev.isErrorFeedbackEnabled !== next.isErrorFeedbackEnabled ||
      prev.isErrorUnderlineEnabled !== next.isErrorUnderlineEnabled
    )
      return false

    // 5. Line position changed significantly (dimming logic)
    // We only care about line shifts if they might cross the dimming threshold
    // Using a 20px buffer to avoid micro-adjustments causing re-renders
    if (Math.abs(prev.activeLineTop - next.activeLineTop) > 20) {
      return false
    }

    return true // Use memoized version
  }
)
Word.displayName = 'Word'

const TypingEngine = ({
  engine,
  testMode,
  testLimit,
  isSmoothCaret,
  isOverlayActive,
  addToast,
  currentLevel,
  isCapsLockOn
}) => {
  const {
    isSmoothCaret: ctxSmoothCaret,
    caretStyle,
    isFireCaretEnabled,
    isErrorFeedbackEnabled,
    isErrorUnderlineEnabled,
    isKineticEnabled,
    difficulty,
    isKeyboardExpanded,
    setIsKeyboardExpanded
  } = useSettings()
  const smoothCaretEnabled = typeof isSmoothCaret === 'boolean' ? isSmoothCaret : ctxSmoothCaret
  const [isCopying, setIsCopying] = useState(false)
  const [isInputFocused, setIsInputFocused] = useState(true)

  const {
    words,
    userInput,
    isFinished,
    isReplaying,
    results,
    caretRef,
    wordContainerRef,
    inputRef,
    resetGame,
    handleInput,
    runReplay,
    telemetry,
    isGhostEnabled,
    ghostPos,
    isTyping,
    skipReplay,
    startTime,
    isLoading,
    liveWpm,
    pb,
    pauseGame,
    resumeGame,
    isPaused,
    isManuallyPaused,
    isKeyboardOverlayEnabled,
    setIsKeyboardOverlayEnabled,
    isBurstGaugeEnabled,
    isOvertakeFlashEnabled
  } = engine

  // --- Caret Snapping Logic (Fixes Rubber-banding) ---
  const [shouldSnap, setShouldSnap] = useState(false)
  const lastCaretPosRef = useRef(null)

  useLayoutEffect(() => {
    if (!engine.caretPos || !smoothCaretEnabled) return

    if (lastCaretPosRef.current) {
      const dx = Math.abs(engine.caretPos.left - lastCaretPosRef.current.left)
      const dy = Math.abs(engine.caretPos.top - lastCaretPosRef.current.top)

      // Detect word jumps (dx > 80) or line wraps (dy > 10)
      if (dy > 10 || dx > 80) {
        setShouldSnap(true)
        const snapTimer = setTimeout(() => setShouldSnap(false), 24)
        return () => clearTimeout(snapTimer)
      }
    }
    lastCaretPosRef.current = engine.caretPos
  }, [engine.caretPos, smoothCaretEnabled])
  // ---------------------------------------------------

  // Auto-expand keyboard if enabled but not expanded?
  // Or maybe keep user preference. Let's keep it manual.

  const handleDoubleClick = useCallback(() => {
    if (words.length === 0 || isCopying) return
    const textToCopy = words.join(' ')

    setIsCopying(true)
    navigator.clipboard
      .writeText(textToCopy)
      .then(() => {
        setTimeout(() => setIsCopying(false), 800)
      })
      .catch((err) => {
        console.error('Failed to copy: ', err)
        addToast?.('Failed to copy sentences', 'error')
        setIsCopying(false)
      })
  }, [words, addToast, isCopying])

  // Focus management
  useEffect(() => {
    if (isOverlayActive) return

    const focusTimer = setTimeout(() => {
      if (!isManuallyPaused) {
        inputRef.current?.focus()
      }
    }, 100)

    const handleGlobalKeyDown = (e) => {
      if (isOverlayActive || e.ctrlKey || e.metaKey || e.altKey) return
      const active = document.activeElement
      const isTypingInput = active === inputRef.current
      const isSlider = active?.classList.contains('vk-mini-slider')
      const isOtherInput =
        active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA') && !isSlider

      if (!isTypingInput && !isOtherInput) {
        if (e.key.length === 1 || e.key === 'Backspace') {
          inputRef.current?.focus()
        }
      }

      // Escape to manually pause
      if (e.key === 'Escape' && startTime && !isFinished && !isPaused) {
        pauseGame(true)
      }
    }

    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => {
      clearTimeout(focusTimer)
      window.removeEventListener('keydown', handleGlobalKeyDown)
    }
  }, [isOverlayActive, isManuallyPaused, words])

  // Track lag from CSS variable for visual feedback
  const [lag, setLag] = useState(0)
  useEffect(() => {
    const updateLag = () => {
      const l = parseInt(document.documentElement.style.getPropertyValue('--ghost-lead')) || 0
      setLag(l)
    }
    const interval = setInterval(updateLag, 250)
    return () => clearInterval(interval)
  }, [])

  let expectedChar
  let expectedOffset = 0
  for (const wordWithNewline of words) {
    const word = wordWithNewline.replace('\n', '')
    if (userInput.length <= expectedOffset + word.length) {
      expectedChar = word[userInput.length - expectedOffset] || ' '
      break
    }
    expectedOffset += word.length + 1
  }

  return (
    <>
      <div
        className={`typing-canvas ${isKeyboardOverlayEnabled && isKeyboardExpanded ? 'has-keyboard' : ''}`}
        onDoubleClick={handleDoubleClick}
        onClick={() => {
          if (isOverlayActive || isManuallyPaused) return
          if (isFinished) {
            resetGame()
          } else {
            inputRef.current?.focus()
          }
        }}
      >
        {createPortal(
          <AnimatePresence>
            {isCopying && (
              <motion.div
                className="copy-badge"
                initial={{ opacity: 0, scale: 0.8, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: -10 }}
                transition={{ type: 'spring', damping: 20, stiffness: 300 }}
              >
                <Check size={12} className="copy-icon" />
                <span>Copied</span>
              </motion.div>
            )}
          </AnimatePresence>,
          document.getElementById('overlay-portal') || document.body
        )}
        <input
          ref={inputRef}
          type="text"
          className="hidden-input"
          aria-label="Typing input field"
          value={userInput}
          onChange={handleInput}
          disabled={isReplaying || isLoading}
          autoFocus
          onFocus={() => {
            setIsInputFocused(true)
            resumeGame()
          }}
          onBlur={() => {
            setIsInputFocused(false)
            pauseGame()
          }}
        />

        <AnimatePresence>
          {startTime &&
            !isFinished &&
            (!isInputFocused || isPaused || isManuallyPaused) &&
            !isOverlayActive && (
              <FocusOverlay
                isVisible={true}
                isManual={isManuallyPaused}
                onFocusRequest={() => {
                  resumeGame()
                  inputRef.current?.focus()
                }}
              />
            )}
        </AnimatePresence>

        <div
          className={`typing-container ${testMode === 'time' ? 'time-mode' : 'words-mode'}`}
          ref={wordContainerRef}
        >
          {!isFinished ? (
            <>
              {isGhostEnabled && startTime && !isFinished && (
                <div
                  className="caret ghost"
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    zIndex: 1,
                    pointerEvents: 'none',
                    transform: `translate3d(${ghostPos.left}px, ${ghostPos.top}px, 0)`,
                    opacity: ghostPos.opacity ?? 1,
                    transition: 'transform 0.05s linear, opacity 0.1s ease-out'
                  }}
                >
                  <div className="ghost-icon">
                    <GhostIcon size={20} />
                  </div>
                </div>
              )}

              <Caret
                innerRef={caretRef}
                pos={engine.caretPos}
                isTyping={isTyping}
                smoothCaretEnabled={smoothCaretEnabled}
                shouldSnap={shouldSnap}
                caretStyle={caretStyle}
                isFireCaretEnabled={isFireCaretEnabled}
                isLoading={isLoading}
                isInputFocused={isInputFocused}
                isPaused={isPaused}
                isManuallyPaused={isManuallyPaused}
              />

              <div className="word-wrapper" key={engine.wordSetId}>
                <AnimatePresence>
                  {isReplaying && (
                    <motion.button
                      className="skip-replay-btn"
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      onClick={skipReplay}
                      style={{
                        position: 'absolute',
                        top: '-1.5rem',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        zIndex: 100
                      }}
                    >
                      <FastForward size={16} />
                      <span>
                        Skip Replay{' '}
                        <span style={{ opacity: 0.6, fontSize: '0.8em' }}>(Esc / Tab)</span>
                      </span>
                    </motion.button>
                  )}
                </AnimatePresence>

                {(() => {
                  let currentIndex = 0
                  return words.map((wordWithN, i) => {
                    const hasNewline = wordWithN.includes('\n')
                    const word = wordWithN.replace('\n', '')

                    const startIndex = currentIndex
                    const isCurrent =
                      userInput.length >= startIndex && userInput.length <= startIndex + word.length
                    const chunk =
                      userInput.length >= startIndex
                        ? userInput.slice(startIndex, startIndex + word.length + 1)
                        : ''

                    // Update index for next word (word + space)
                    currentIndex += word.length + 1

                    return (
                      <React.Fragment key={i}>
                        <Word
                          word={word}
                          chunk={chunk}
                          isCurrent={isCurrent}
                          startIndex={startIndex}
                          isErrorFeedbackEnabled={isErrorFeedbackEnabled}
                          isErrorUnderlineEnabled={isErrorUnderlineEnabled}
                          isKineticEnabled={isKineticEnabled}
                          activeLineTop={engine.activeLineTop}
                        />
                        {hasNewline && <div style={{ flexBasis: '100%', height: 0 }} />}
                      </React.Fragment>
                    )
                  })
                })()}
              </div>
            </>
          ) : null}
        </div>
      </div>

      {createPortal(
        <>
          <AnimatePresence>
            {isFinished && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="results-overlay"
              >
                <ResultsView
                  results={results}
                  telemetry={telemetry}
                  testMode={testMode}
                  testLimit={testLimit}
                  onRestart={resetGame}
                  onRepeat={() => resetGame({ words })}
                  onReplay={runReplay}
                />
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {isKeyboardOverlayEnabled && !isFinished && !isReplaying && (
              <VirtualKeyboard
                isVisible={true}
                difficulty={difficulty}
                wordProgress={engine.wordProgress}
                currentLevel={currentLevel}
                onClose={() => setIsKeyboardOverlayEnabled(false)}
                isExpanded={isKeyboardExpanded}
                onToggleExpanded={() => setIsKeyboardExpanded(!isKeyboardExpanded)}
                isCapsLockOn={isCapsLockOn}
                isRedlining={liveWpm >= 60 || (liveWpm > pb && pb > 0)}
                isLosing={lag > 5}
                liveWpm={liveWpm}
                pb={pb}
                expectedChar={expectedChar}
              />
            )}
          </AnimatePresence>

          <AnimatePresence>
            {engine.isLoading && (
              <motion.div
                key="loader"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={{
                  height: '2px',
                  width: '100%',
                  maxWidth: '600px',
                  background: 'var(--bg-color)',
                  position: 'fixed',
                  bottom: '40px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  overflow: 'hidden',
                  borderRadius: '1px',
                  zIndex: 20000
                }}
              >
                <motion.div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    height: '100%',
                    width: '100%',
                    background:
                      'linear-gradient(90deg, transparent, var(--main-color), transparent)',
                    transform: 'translateX(-100%)'
                  }}
                  animate={{ transform: 'translateX(100%)' }}
                  transition={{ repeat: Infinity, duration: 1.5, ease: 'easeInOut' }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </>,
        document.getElementById('overlay-portal') || document.body
      )}
    </>
  )
}

export default TypingEngine
