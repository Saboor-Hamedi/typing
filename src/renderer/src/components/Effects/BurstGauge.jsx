import React, { useMemo, useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import './BurstGauge.css'

const BurstGauge = ({ wpm, pb, isEnabled, isOvertakeFlashEnabled = true, tabIndex }) => {
  const maxWpm = 250
  const segmentCount = 80 // Increased for higher resolution linear bar
  const lastWpmRef = useRef(wpm)
  const [justOvertook, setJustOvertook] = useState(false)
  const [lag, setLag] = useState(0)

  useEffect(() => {
    if (!isOvertakeFlashEnabled) {
      lastWpmRef.current = wpm
      return
    }
    if (wpm > pb && lastWpmRef.current <= pb && pb > 0) {
      setJustOvertook(true)
      const t = setTimeout(() => setJustOvertook(false), 1200)
      return () => clearTimeout(t)
    }
    lastWpmRef.current = wpm
  }, [wpm, pb, isOvertakeFlashEnabled])

  useEffect(() => {
    const updateLag = () => {
      const l = parseInt(document.documentElement.style.getPropertyValue('--ghost-lead')) || 0
      setLag(l)
    }
    const interval = setInterval(updateLag, 250)
    return () => clearInterval(interval)
  }, [])

  const isLosing = lag > 5
  const isRedlining = wpm > pb && pb > 0
  const activeSegments = Math.min(Math.floor((wpm / maxWpm) * segmentCount), segmentCount)
  const pbPos = pb > 0 ? (Math.min(pb, maxWpm) / maxWpm) * 100 : null

  return (
    <div
      className={`burst-gauge-container ${justOvertook ? 'overtake-flash' : ''}`}
      tabIndex={tabIndex}
      style={{
        opacity: isEnabled ? 1 : 0.1,
        transition: 'opacity 0.4s cubic-bezier(0.16, 1, 0.3, 1)'
      }}
    >
      <div className="gauge-linear-wrapper">
        <div className="gauge-track-bg" />
        <div className="gauge-segments">
          {Array.from({ length: segmentCount }).map((_, i) => {
            const isActive = i < activeSegments
            // Calculate color based on position
            let colorClass = ''
            if (isActive) {
              if (isLosing) colorClass = 'is-losing'
              else if (isRedlining && i >= (pb / maxWpm) * segmentCount) colorClass = 'is-redline'
              else colorClass = 'active'
            }

            return (
              <motion.div
                key={i}
                className={`gauge-segment ${colorClass}`}
                initial={false}
                animate={{
                  height: isActive ? '100%' : '30%',
                  opacity: isActive ? 1 : 0.1
                }}
                transition={{
                  type: 'spring',
                  stiffness: 300,
                  damping: 30,
                  delay: isActive ? i * 0.002 : 0
                }}
              />
            )
          })}

          {pbPos !== null && (
            <div className="segment-pb-marker" style={{ left: `${pbPos}%` }}>
              <div className="pb-glow" />
              <span className="pb-label-nano">PB {Math.round(pb)}</span>
            </div>
          )}
        </div>

        <div className="gauge-info-row">
          <div className="gauge-meta-left">
            <span className="meta-label text-blue">{isLosing ? 'LAGGING' : ''}</span>
          </div>
          <div className="gauge-center-stats">
            <motion.span
              className="gauge-wpm-main"
              animate={{
                scale: isRedlining ? [1, 1.02, 1] : 1
              }}
              transition={{ repeat: Infinity, duration: 0.4 }}
            >
              {Math.round(wpm)}
            </motion.span>
            <span className="gauge-wpm-label">Units/Min</span>
          </div>
          <div className="gauge-meta-right">
            <span className="meta-label text-red">{isRedlining ? 'REDLINE' : ''}</span>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isEnabled && (isLosing || justOvertook) && (
          <motion.div
            className={`hud-alert ${isLosing ? 'alert-blue' : 'alert-green'}`}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
          >
            {isLosing ? 'TRAFFIC INTERFERENCE DETECTED' : 'OVERTAKE SUCCESSFUL'}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default BurstGauge
