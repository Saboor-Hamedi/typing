import { useEffect, useState, memo, useMemo, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { KEYBOARD_LAYOUT } from '../../utils/keyboardMap'
import { useSettings } from '../../contexts/SettingsContext'
import './VirtualKeyboard.css'

// Memoized footer to prevent re-renders
const KeyboardFooter = memo(
  ({ difficulty, currentLevel, wordProgress, opacity, onOpacityChange }) => (
    <footer className="vk-footer-ribbon">
      <div className="vk-footer-section left">
        <div className="vk-telemetry-item">
          <span className="vk-label">RANK</span>
          <div className="vk-level-container">
            <span className="vk-level-txt">LVL</span>
            <span className="vk-level-val">{currentLevel || 1}</span>
          </div>
        </div>

        {/* Subtle Opacity Slider */}
        <div className="vk-opacity-control">
          <span className="vk-label">GLASS</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={opacity}
            onChange={(e) => onOpacityChange(parseFloat(e.target.value))}
            className="vk-mini-slider"
          />
        </div>
      </div>

      <div className="vk-footer-section center">
        <div className={`vk-badge-capsule ${difficulty || 'intermediate'}`}>
          {difficulty === 'beginner'
            ? 'BEGINNER'
            : difficulty === 'advanced'
              ? 'ADVANCED'
              : 'INTERMEDIATE'}
        </div>
      </div>

      <div className="vk-footer-section right">
        {wordProgress && (
          <div className="vk-telemetry-item align-right">
            <span className="vk-label">PROGRESS</span>
            <div className="vk-counter-container">
              <span className="vk-count-typed">{wordProgress.typed}</span>
              <span className="vk-count-sep">OF</span>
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
  ({ label, dataKey, className, isActive, onPress, onRelease, isCapsLockOn }) => {
    return (
      <div
        className={`${className} ${isActive ? 'active' : ''}`}
        onMouseDown={() => onPress(dataKey)}
        onMouseUp={() => onRelease(dataKey)}
        onMouseLeave={() => onRelease(dataKey)}
      >
        {label === 'Caps' && <div className={`vk-caps-indicator ${isCapsLockOn ? 'on' : ''}`} />}
        {label === 'Space' ? '' : label}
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
  isCapsLockOn
}) => {
  const { keyboardOpacity, setKeyboardOpacity } = useSettings()
  const [activeKeys, setActiveKeys] = useState({})

  useEffect(() => {
    if (!isVisible) return

    const handleKeyDown = (e) => {
      // Don't interfere with typing - just track visual state
      let key = e.key
      if (key === ' ') key = 'Space'

      // Use e.code for Shift to distinguish Left/Right
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        setActiveKeys((prev) => ({ ...prev, [e.code.toLowerCase()]: true }))
        return
      }

      if (key === 'Enter') key = 'Enter'
      if (key === 'Backspace') key = 'Backspace'
      if (key === 'Tab') key = 'Tab'
      if (key === 'CapsLock') key = 'Caps'

      setActiveKeys((prev) => ({ ...prev, [key.toLowerCase()]: true }))
    }

    const handleKeyUp = (e) => {
      let key = e.key
      if (key === ' ') key = 'Space'

      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        setActiveKeys((prev) => {
          const next = { ...prev }
          delete next[e.code.toLowerCase()]
          return next
        })
        return
      }

      if (key === 'CapsLock') key = 'Caps'

      setActiveKeys((prev) => {
        const next = { ...prev }
        delete next[key.toLowerCase()]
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
  const keyboardKeys = useMemo(
    () => (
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

              let lookupKey = key.toLowerCase()
              if (key === 'Enter') lookupKey = 'enter'
              if (key === 'Backspace') lookupKey = 'backspace'

              // Distinguish Shift keys
              let isActive = activeKeys[lookupKey]
              if (key === 'Shift') {
                const isLeft = kIdx === 0
                isActive = isLeft ? activeKeys['shiftleft'] : activeKeys['shiftright']
              }

              // Persist appearance for CapsLock
              if (key === 'Caps' && isCapsLockOn) {
                isActive = true
              }

              const finalKey =
                key === 'Shift' ? (kIdx === 0 ? 'shiftleft' : 'shiftright') : lookupKey

              return (
                <VirtualKey
                  key={`${key}-${rIdx}-${kIdx}`}
                  label={key}
                  dataKey={finalKey}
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
    ),
    [activeKeys, handleKeyMouseDown, handleKeyMouseUp, isCapsLockOn]
  )

  return (
    <motion.div
      className={`virtual-keyboard-overlay ${!isExpanded ? 'collapsed' : ''}`}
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
                type: 'spring',
                damping: 20,
                stiffness: 150,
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
        />
      </div>
    </motion.div>
  )
}

export default memo(VirtualKeyboard)
