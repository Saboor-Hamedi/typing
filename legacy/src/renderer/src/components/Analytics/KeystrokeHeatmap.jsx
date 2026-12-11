import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { KEYBOARD_LAYOUT, FINGER_MAP, FINGER_NAMES } from '../../utils/keyboardMap'
import './KeystrokeHeatmap.css'

const KeystrokeHeatmap = ({ keyLatencies }) => {
  // 1. Calculate stats per key
  const stats = useMemo(() => {
    if (!keyLatencies) return { keyAvg: {}, maxLatency: 0 }

    const keyAvg = {}
    let maxLatency = 0
    let minLatency = 9999

    Object.entries(keyLatencies).forEach(([key, latencies]) => {
      if (!latencies || latencies.length === 0) return
      // avg
      const sum = latencies.reduce((a, b) => a + b, 0)
      const avg = sum / latencies.length
      keyAvg[key.toLowerCase()] = avg
      if (avg > maxLatency) maxLatency = avg
      if (avg < minLatency) minLatency = avg
    })

    if (minLatency === 9999) minLatency = 0

    return { keyAvg, maxLatency, minLatency }
  }, [keyLatencies])

  // 2. Helper to get color based on latency
  const getKeyColor = (key) => {
    const k = key.toLowerCase()
    const hitCount = keyLatencies?.[k]?.length || 0
    if (hitCount === 0) return 'var(--sub-alt-color)' // Not pressed

    const avg = stats.keyAvg[k]
    if (!avg) return 'var(--sub-alt-color)'

    // Normalize 0-1
    // Faster (lower latency) -> Green/Blue
    // Slower (higher latency) -> Red/Orange

    // We can define a "good" speed. e.g. 100ms is fast, 300ms is slow.
    // Or relative to min/max.

    // Let's use a simple relative scale for now
    const range = stats.maxLatency - stats.minLatency || 1
    const normalized = (avg - stats.minLatency) / range // 0 (fastest) to 1 (slowest)

    // HSL: 120 (Green) -> 0 (Red)
    const hue = (1 - normalized) * 120
    return `hsl(${hue}, 70%, 45%)`
  }

  // 3. Render
  return (
    <div className="heatmap-container">
      <div className="heatmap-keyboard">
        {KEYBOARD_LAYOUT.map((row, rIdx) => (
          <div key={rIdx} className="keyboard-row">
            {row.map((key, kIdx) => {
              // Special width keys
              let className = 'key-cap'
              if (key === 'Space') className += ' key-space'
              if (key === 'Shift') className += ' key-shift'
              if (key === 'Enter') className += ' key-enter'
              if (key === 'Backspace') className += ' key-backspace'
              if (key === 'Tab') className += ' key-tab'
              if (key === 'Caps') className += ' key-caps'

              // Display label
              const label = key === 'Space' ? '' : key

              // Color
              // Map special chars if needed, but for now simple matching
              // keyLatencies keys are chars like 'a', 'b', ' ' (space)

              let loopKey = key
              if (key === 'Space') loopKey = ' '

              // We only color single letters/numbers usually
              const color = getKeyColor(loopKey)
              const avg = stats.keyAvg[loopKey.toLowerCase()]

              return (
                <motion.div
                  key={`${key}-${rIdx}-${kIdx}`}
                  className={className}
                  style={{
                    backgroundColor:
                      hitCount(loopKey) > 0 ? color : 'rgba(var(--bg-color-rgb), 0.5)',
                    borderColor: hitCount(loopKey) > 0 ? color : 'var(--sub-alt-color)',
                    color: hitCount(loopKey) > 0 ? '#fff' : 'var(--sub-color)'
                  }}
                  whileHover={{ scale: 1.1, zIndex: 10 }}
                >
                  <span className="key-label">{label}</span>
                  {avg && <span className="key-stat">{Math.round(avg)}ms</span>}
                </motion.div>
              )
            })}
          </div>
        ))}
      </div>

      <div className="heatmap-legend">
        <div className="legend-item">
          <div className="color-box" style={{ background: 'hsl(120, 70%, 45%)' }}></div>
          <span>Fastest ({Math.round(stats.minLatency)}ms)</span>
        </div>
        <div className="legend-item">
          <div className="color-box" style={{ background: 'hsl(0, 70%, 45%)' }}></div>
          <span>Slowest ({Math.round(stats.maxLatency)}ms)</span>
        </div>
      </div>

      {/* Finger Analysis could go here */}
    </div>
  )

  function hitCount(key) {
    return keyLatencies?.[key.toLowerCase()]?.length || 0
  }
}

export default KeystrokeHeatmap
