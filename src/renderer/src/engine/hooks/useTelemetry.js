import { useState, useRef, useCallback } from 'react'
import { CircularBuffer } from '../../utils/helpers'

export function useTelemetry() {
  const [telemetry, setTelemetry] = useState([])
  const telemetryBufferRef = useRef(new CircularBuffer(1000))

  const updateTelemetry = useCallback((sec, currentWpm, currentRaw) => {
    // Only push if different from last to avoid duplication
    const arr = telemetryBufferRef.current.toArray()
    const last = arr[arr.length - 1]
    if (last && last.sec === Math.round(sec * 10) / 10) return

    telemetryBufferRef.current.push({
      sec: Math.round(sec * 10) / 10,
      wpm: currentWpm,
      raw: currentRaw
    })
    // setTelemetry is intentionally deferred
  }, [])

  const finalizeTelemetry = useCallback(() => {
    setTelemetry(telemetryBufferRef.current.toArray())
  }, [])

  const resetTelemetry = useCallback(() => {
    telemetryBufferRef.current.clear()
    setTelemetry([])
  }, [])

  return {
    telemetry,
    updateTelemetry,
    finalizeTelemetry,
    resetTelemetry
  }
}
