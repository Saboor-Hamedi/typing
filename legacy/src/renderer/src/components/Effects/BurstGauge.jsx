import React, { useMemo, useState, useEffect, useRef, memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import './BurstGauge.css'

const BurstGauge = memo(
  ({
    wpm = 0,
    pb = 0,
    isEnabled,
    isOvertakeFlashEnabled = true,
    tabIndex,
    variant = 'standalone'
  }) => {
    const maxWpm = 250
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
    const isRedlining = wpm >= 60 || (wpm > pb && pb > 0)

    if (variant === 'speedometer') {
      const angle = Math.min((wpm / maxWpm) * 240 - 120, 120) // -120 to 120 deg
      const pbAngle = pb > 0 ? Math.min((pb / maxWpm) * 240 - 120, 120) : null
      const radius = 45
      const circumference = 2 * Math.PI * radius
      const dashOffset = circumference - ((Math.min(wpm / maxWpm, 1) * 240) / 360) * circumference

      return (
        <div
          className={`vk-speedometer-harness ${isRedlining ? 'redline' : ''} ${isLosing ? 'losing' : ''}`}
        >
          <svg viewBox="0 0 100 100" className="vk-speedo-svg">
            {/* Background Track - Theme Harmonized */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="rgba(var(--sub-color-rgb), 0.15)"
              strokeWidth="4"
              strokeDasharray={`${(240 / 360) * circumference} ${circumference}`}
              strokeDashoffset={-(240 / 360 / 2) * circumference}
              transform="rotate(60 50 50)"
              strokeLinecap="butt"
            />
            {/* Active Track */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeDasharray={`${((Math.min(wpm / maxWpm, 1) * 240) / 360) * circumference} ${circumference}`}
              strokeDashoffset={0}
              className="vk-speedo-active-track"
              transform="rotate(150 50 50)"
              strokeLinecap={wpm > 0 ? 'round' : 'butt'}
              style={{ transition: 'stroke-dasharray 0.3s cubic-bezier(0.16, 1, 0.3, 1)' }}
            />
            {/* PB Marker */}
            {pbAngle !== null && (
              <line
                x1="50"
                y1="5"
                x2="50"
                y2="12"
                stroke="white"
                strokeWidth="2"
                transform={`rotate(${pbAngle} 50 50)`}
                className="vk-speedo-pb-tick"
              />
            )}
          </svg>

          <div className="vk-speedo-content">
            <motion.span
              className="vk-speedo-val"
              animate={{ scale: isRedlining ? [1, 1.1, 1] : 1 }}
              transition={{ repeat: Infinity, duration: 0.4 }}
            >
              {Math.round(wpm)}
            </motion.span>
            <span className="vk-speedo-unit">WPM</span>
          </div>
        </div>
      )
    }

    const segmentCount = variant === 'integrated' ? 12 : 80
    const activeSegments = Math.min(Math.floor((wpm / maxWpm) * segmentCount), segmentCount)
    const pbPos = pb > 0 ? (Math.min(pb, maxWpm) / maxWpm) * 100 : null

    return (
      <div
        className={`burst-gauge-container variant-${variant} ${justOvertook ? 'overtake-flash' : ''}`}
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
              let colorClass = ''
              if (isActive) {
                if (isLosing) colorClass = 'is-losing'
                else if (isRedlining && i >= (pb / maxWpm) * segmentCount) colorClass = 'is-redline'
                else colorClass = 'active'
              }

              return (
                <div
                  key={i}
                  className={`gauge-segment ${colorClass}`}
                  style={{
                    height: isActive ? '100%' : '30%',
                    opacity: isActive ? 1 : 0.1,
                    transition: `height 0.2s cubic-bezier(0.16, 1, 0.3, 1), 
                               opacity 0.2s cubic-bezier(0.16, 1, 0.3, 1)`,
                    transitionDelay: isActive ? `${i * 0.001}s` : '0s'
                  }}
                />
              )
            })}

            {pbPos !== null && variant !== 'integrated' && (
              <div className="segment-pb-marker" style={{ left: `${pbPos}%` }}>
                <div className="pb-glow" />
                <span className="pb-label-nano">PB {Math.round(pb)}</span>
              </div>
            )}
          </div>

          <div className="gauge-info-row">
            <div className="gauge-meta-left">
              <span className="meta-label text-blue">
                {isLosing && variant !== 'integrated' ? 'LAGGING' : ''}
              </span>
            </div>
            <div className="gauge-center-stats">
              <motion.span
                className="gauge-wpm-main"
                animate={{
                  scale: isRedlining ? [1, 1.05, 1] : 1
                }}
                transition={{ repeat: Infinity, duration: 0.4 }}
              >
                {Math.round(wpm)}
              </motion.span>
              <span className="gauge-wpm-label">WPM</span>
            </div>
            <div className="gauge-meta-right">
              <span className="meta-label text-red">
                {isRedlining && variant !== 'integrated' ? 'REDLINE' : ''}
              </span>
            </div>
          </div>
        </div>

        <AnimatePresence>
          {isEnabled && variant !== 'integrated' && (isLosing || justOvertook) && (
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
)

export default BurstGauge
