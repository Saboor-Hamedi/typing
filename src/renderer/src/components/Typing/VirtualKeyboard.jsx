import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { KEYBOARD_LAYOUT } from '../../utils/keyboardMap'
import './VirtualKeyboard.css'

const VirtualKeyboard = ({ isVisible }) => {
  const [activeKeys, setActiveKeys] = useState({})

  useEffect(() => {
    if (!isVisible) return

    const handleKeyDown = (e) => {
      let key = e.key
      if (key === ' ') key = 'Space'

      // Handle special casing for visual map
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') key = 'Shift'
      if (key === 'Enter') key = 'Enter'
      if (key === 'Backspace') key = 'Backspace'
      if (key === 'Tab') key = 'Tab'
      if (key === 'CapsLock') key = 'Caps'

      setActiveKeys((prev) => ({ ...prev, [key.toLowerCase()]: true }))
    }

    const handleKeyUp = (e) => {
      let key = e.key
      if (key === ' ') key = 'Space'

      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') key = 'Shift'
      if (key === 'CapsLock') key = 'Caps'

      setActiveKeys((prev) => {
        const next = { ...prev }
        delete next[key.toLowerCase()]
        return next
      })
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [isVisible])

  return (
    <motion.div
      className="virtual-keyboard-overlay"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.3 }}
    >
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

            // Fix lookup logic
            let lookupKey = key.toLowerCase()
            if (key === 'Enter') lookupKey = 'enter'
            if (key === 'Backspace') lookupKey = 'backspace'

            const isActive = activeKeys[lookupKey]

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
    </motion.div>
  )
}

export default VirtualKeyboard
