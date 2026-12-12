import { useEffect, useState, memo, useMemo, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { KEYBOARD_LAYOUT, NUMPAD_LAYOUT, getMainCode, getNumpadCode } from '../../utils/keyboardMap'
import { useSettings } from '../../contexts/SettingsContext'
import BurstGauge from '../Effects/BurstGauge'
import KeyboardHandsOverlay from './KeyboardHandsOverlay'
import './VirtualKeyboard.css'

// Memoized footer to prevent re-renders
const KeyboardFooter = memo(
  ({ difficulty, currentLevel, wordProgress, opacity, onOpacityChange, onDifficultyChange }) => (
    <footer className="vk-footer-ribbon">
      <div className="vk-footer-section left">
        {/* Subtle Opacity Slider */}
        <div
          className="vk-opacity-control"
          style={{ marginLeft: 0, paddingLeft: 0, borderLeft: 'none' }}
        >
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            title="Adjust Keyboard Opacity"
            value={opacity}
            onChange={(e) => onOpacityChange(parseFloat(e.target.value))}
            className="vk-mini-slider"
          />
        </div>
      </div>

      <div className="vk-footer-section center">
        <div className="vk-difficulty-switcher">
          <button
            className={`vk-diff-btn ${difficulty === 'beginner' ? 'active beginner' : ''}`}
            onClick={() => onDifficultyChange('beginner')}
          >
            BEG
          </button>
          <div className="vk-diff-sep" />
          <button
            className={`vk-diff-btn ${difficulty === 'intermediate' ? 'active intermediate' : ''}`}
            onClick={() => onDifficultyChange('intermediate')}
          >
            INT
          </button>
          <div className="vk-diff-sep" />
          <button
            className={`vk-diff-btn ${difficulty === 'advanced' ? 'active advanced' : ''}`}
            onClick={() => onDifficultyChange('advanced')}
          >
            ADV
          </button>
        </div>
      </div>

      <div className="vk-footer-section right">
        {wordProgress && (
          <div className="vk-telemetry-item align-right">
            <div className="vk-counter-container">
              <span className="vk-count-typed">{wordProgress.typed}</span>
              <span className="vk-count-sep">/</span>
              <span className="vk-count-total">{wordProgress.total}</span>
            </div>
          </div>
        )}
      </div>
    </footer>
  )
)

KeyboardFooter.displayName = 'KeyboardFooter'

// Sub-component for individual keys to isolate re-renders
const VirtualKey = memo(
  ({ label, dataKey, dataLabel, className, isActive, onPress, onRelease, isCapsLockOn }) => {
    const displayLabel = useMemo(() => {
      if (label.length === 1 && /^[a-z]$/i.test(label)) {
        return isCapsLockOn ? label.toUpperCase() : label.toLowerCase()
      }
      return label === 'Space' ? '' : label
    }, [label, isCapsLockOn])

    return (
      <div
        className={`${className} ${isActive ? 'active' : ''}`}
        data-key={dataLabel}
        data-code={dataKey}
        onMouseDown={() => onPress(dataKey)}
        onMouseUp={() => onRelease(dataKey)}
        onMouseLeave={() => onRelease(dataKey)}
      >
        {label === 'Caps' && <div className={`vk-caps-indicator ${isCapsLockOn ? 'on' : ''}`} />}
        {displayLabel}
      </div>
    )
  }
)

VirtualKey.displayName = 'VirtualKey'

const VirtualKeyboard = ({
  isVisible,
  difficulty,
  wordProgress,
  currentLevel,
  onClose,
  isExpanded,
  onToggleExpanded,
  isCapsLockOn,
  isRedlining,
  isLosing,
  liveWpm,
  pb,
  expectedChar
}) => {
  const { keyboardOpacity, setKeyboardOpacity, setDifficulty } = useSettings()
  const [activeKeys, setActiveKeys] = useState({})
  const boardRef = useRef(null)

  useEffect(() => {
    if (!isVisible) return

    const handleKeyDown = (e) => {
      // Use e.code as the source of truth to distinguish Numpad from Digits
      const code = e.code.toLowerCase()
      const updates = { [code]: true }

      // Fallback for letters using e.key to support different layouts (e.g. AZERTY)
      if (/^[a-zA-Z]$/.test(e.key)) {
        updates[`key${e.key.toLowerCase()}`] = true
      }

      setActiveKeys((prev) => ({ ...prev, ...updates }))
    }

    const handleKeyUp = (e) => {
      const code = e.code.toLowerCase()
      setActiveKeys((prev) => {
        const next = { ...prev }
        delete next[code]

        // Also clear the fallback
        if (/^[a-zA-Z]$/.test(e.key)) {
          delete next[`key${e.key.toLowerCase()}`]
        }

        return next
      })
    }

    // Use capture phase to ensure we catch all key events
    window.addEventListener('keydown', handleKeyDown, true)
    window.addEventListener('keyup', handleKeyUp, true)
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true)
      window.removeEventListener('keyup', handleKeyUp, true)
    }
  }, [isVisible])

  // Stabilize callbacks to prevent key re-renders
  const handleKeyMouseDown = useCallback((finalKey) => {
    setActiveKeys((prev) => ({ ...prev, [finalKey]: true }))
  }, [])

  const handleKeyMouseUp = useCallback((finalKey) => {
    setActiveKeys((prev) => {
      const next = { ...prev }
      delete next[finalKey]
      return next
    })
  }, [])

  // Render the keyboard grid
  const keyboardKeys = useMemo(() => {
    return (
      <div className="vk-sections-wrapper">
        {/* Integrated Speedometer Gauge - Left Side */}
        <BurstGauge wpm={liveWpm || 0} pb={pb || 0} isEnabled={true} variant="speedometer" />

        <div className="vk-gauge-divider" />

        <div className="vk-board-group" ref={boardRef}>
          <div className="vk-keys-inner">
            {KEYBOARD_LAYOUT.map((row, rIdx) => (
              <div key={rIdx} className="vk-row">
                {row.map((key, kIdx) => {
                  let className = 'vk-cell'
                  if (key === 'Space') className += ' vk-space'
                  if (key === 'Shift') className += ' vk-shift'
                  if (key === 'Enter') className += ' vk-enter'
                  if (key === 'Backspace') className += ' vk-backspace'
                  if (key === 'Tab') className += ' vk-tab'
                  if (key === 'Caps') className += ' vk-caps'

                  const dataKey = getMainCode(key, kIdx)
                  // Expanded matching logic: Check code, key, or dataKey directly
                  const isActive =
                    activeKeys[dataKey] || activeKeys[key.toLowerCase()] || activeKeys[key]

                  return (
                    <VirtualKey
                      key={`main-${key}-${rIdx}-${kIdx}`}
                      label={key}
                      dataKey={dataKey}
                      dataLabel={key === 'Space' ? 'space' : key.toLowerCase()}
                      className={className}
                      isActive={isActive}
                      onPress={handleKeyMouseDown}
                      onRelease={handleKeyMouseUp}
                      isCapsLockOn={isCapsLockOn}
                    />
                  )
                })}
              </div>
            ))}
          </div>

          <div className="vk-numpad-divider" />

          <div className="vk-numpad-inner">
            {NUMPAD_LAYOUT.map((row, rIdx) => (
              <div key={`num-${rIdx}`} className="vk-row">
                {row.map((key, kIdx) => {
                  const dataKey = getNumpadCode(key)
                  const isActive = activeKeys[dataKey] || activeKeys[key]
                  let className = 'vk-cell'
                  if (key === '0') className += ' vk-numpad-zero'

                  return (
                    <VirtualKey
                      key={`num-${key}-${rIdx}-${kIdx}`}
                      label={key}
                      dataKey={dataKey}
                      dataLabel={`numpad${key.toLowerCase()}`}
                      className={className}
                      isActive={isActive}
                      onPress={handleKeyMouseDown}
                      onRelease={handleKeyMouseUp}
                      isCapsLockOn={isCapsLockOn}
                    />
                  )
                })}
              </div>
            ))}
          </div>
          <KeyboardHandsOverlay boardRef={boardRef} activeKeys={activeKeys} expectedChar={expectedChar} />
        </div>
      </div>
    )
  }, [activeKeys, expectedChar, handleKeyMouseDown, handleKeyMouseUp, isCapsLockOn, liveWpm, pb])

  return (
    <motion.div
      className={`virtual-keyboard-overlay ${!isExpanded ? 'collapsed' : ''} ${isRedlining ? 'redline' : ''} ${isLosing ? 'interference' : ''}`}
      initial={{ opacity: 0, y: 30, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 30, scale: 0.98 }}
      transition={{
        type: 'spring',
        damping: 18,
        stiffness: 120,
        mass: 1
      }}
      layout={false}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onMouseUp={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{ '--vk-opacity': keyboardOpacity }}
    >
      <button
        className="vk-toggle-btn"
        onClick={onToggleExpanded}
        title={isExpanded ? 'Collapse Keyboard' : 'Expand Keyboard'}
      >
        {isExpanded ? <ChevronDown size={20} /> : <ChevronUp size={20} />}
      </button>

      <div className="vk-content-ribbon">
        <AnimatePresence mode="wait">
          {isExpanded && (
            <motion.div
              key="keyboard-keys"
              className="vk-keys-container"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{
                height: {
                  duration: 0.3,
                  ease: [0.4, 0, 0.2, 1]
                } /* Standard ease for height to prevent bounce */,
                opacity: { duration: 0.2 }
              }}
              layout={false}
            >
              {keyboardKeys}
            </motion.div>
          )}
        </AnimatePresence>

        <KeyboardFooter
          difficulty={difficulty}
          currentLevel={currentLevel}
          wordProgress={wordProgress}
          opacity={keyboardOpacity}
          onOpacityChange={setKeyboardOpacity}
          onDifficultyChange={setDifficulty}
        />
      </div>
    </motion.div>
  )
}

export default memo(VirtualKeyboard)
