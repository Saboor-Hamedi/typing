import { useEffect, useState, memo, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { KEYBOARD_LAYOUT } from '../../utils/keyboardMap'
import './VirtualKeyboard.css'

// Memoized footer to prevent re-renders
const KeyboardFooter = memo(({ difficulty, currentLevel, wordProgress }) => (
  <footer className="vk-footer-ribbon">
    <div className="vk-footer-section left">
      <div className="vk-telemetry-item">
        <span className="vk-label">RANK</span>
        <div className="vk-level-container">
          <span className="vk-level-txt">LVL</span>
          <span className="vk-level-val">{currentLevel || 1}</span>
        </div>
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
))

KeyboardFooter.displayName = 'KeyboardFooter'

const VirtualKeyboard = ({
  isVisible,
  difficulty,
  wordProgress,
  currentLevel,
  onClose,
  isExpanded,
  onToggleExpanded
}) => {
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

  // Memoize the keyboard keys rendering to isolate re-renders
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

              // Distinguish Shift keys during render
              let isActive = activeKeys[lookupKey]
              if (key === 'Shift') {
                const isLeft = kIdx === 0
                isActive = isLeft ? activeKeys['shiftleft'] : activeKeys['shiftright']
              }

              return (
                <div
                  key={`${key}-${rIdx}-${kIdx}`}
                  className={`${className} ${isActive ? 'active' : ''}`}
                >
                  {key === 'Space' ? '' : key}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    ),
    [activeKeys]
  )

  return (
    <motion.div
      className={`virtual-keyboard-overlay ${!isExpanded ? 'collapsed' : ''}`}
      initial={{ opacity: 0, y: 100 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 100 }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      layout={false}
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
              transition={{ duration: 0.3, ease: 'easeOut' }}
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
        />
      </div>
    </motion.div>
  )
}

export default memo(VirtualKeyboard)
