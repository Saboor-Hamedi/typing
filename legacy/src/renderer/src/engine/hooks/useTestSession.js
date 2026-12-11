import { useState, useCallback, useEffect } from 'react'
import { supabase } from '../../utils/supabase'

export function useTestSession(testMode, testLimit) {
  const [isFinished, setIsFinished] = useState(false)
  const [results, setResults] = useState({ wpm: 0, rawWpm: 0, accuracy: 0, errors: 0, duration: 0 })
  const [pb, setPb] = useState(0)
  const [testHistory, setTestHistory] = useState([])
  const [isStoreLoaded, setIsStoreLoaded] = useState(false)

  // Load initial data
  useEffect(() => {
    const loadData = async () => {
      try {
        if (window.api && (window.api.settings || window.api.data)) {
          const savedPb = (await window.api.data.get('pb')) || 0
          setPb(savedPb)
          const savedHistory = (await window.api.data.get('history')) || []
          setTestHistory(savedHistory)
          setIsStoreLoaded(true)
        }
      } catch {
        // Fallback or dev mode
        setIsStoreLoaded(true)
      }
    }
    loadData()
  }, [])

  const calculateResults = useCallback(
    (finalInput, targetText, durationSeconds) => {
      let correctChars = 0
      let errors = 0

      // Compare characters
      for (let i = 0; i < Math.min(finalInput.length, targetText.length); i++) {
        if (finalInput[i] === targetText[i]) {
          correctChars++
        } else {
          errors++
        }
      }

      // Add extra errors for shorter input in words mode
      if (finalInput.length < targetText.length && testMode === 'words') {
        errors += targetText.length - finalInput.length
      }

      const durationInMinutes = durationSeconds / 60
      const wpm = Math.max(0, Math.round(correctChars / 5 / durationInMinutes))
      const rawWpm = Math.max(0, Math.round(finalInput.length / 5 / durationInMinutes))
      const accuracy =
        finalInput.length > 0 ? Math.round((correctChars / finalInput.length) * 100) : 100

      return { wpm, rawWpm, accuracy, errors, duration: Math.round(durationSeconds) }
    },
    [testMode]
  )

  const saveResults = useCallback(
    async (newResults) => {
      const isNewPb = newResults.wpm > pb
      const finalResults = { ...newResults, isNewPb }

      setResults(finalResults)
      setIsFinished(true)

      // Local Storage
      if (window.api && window.api.data) {
        try {
          if (isNewPb) {
            await window.api.data.set('pb', newResults.wpm)
            setPb(newResults.wpm)
          }
          // History update
          const newEntry = {
            wpm: newResults.wpm,
            accuracy: newResults.accuracy,
            mode: testMode,
            limit: testLimit,
            date: new Date().toISOString()
          }
          // Get latest history from state to be safe, or re-fetch? State is usually fine here.
          const updatedHistory = [newEntry, ...testHistory].slice(0, 50)
          await window.api.data.set('history', updatedHistory)
          setTestHistory(updatedHistory)
        } catch (e) {
          console.error('Failed to save local results', e)
        }
      }

      // Cloud Sync
      try {
        const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true
        if (isOnline) {
          const {
            data: { session },
            error
          } = await supabase.auth.getSession()
          if (!error && session?.user) {
            const payload = {
              user_id: session.user.id,
              wpm: newResults.wpm,
              accuracy: newResults.accuracy,
              mode: testMode,
              test_limit: testLimit
            }
            const { error: insertAction } = await supabase.from('scores').insert(payload)
            if (insertAction) {
              // Fallback attempt
              await supabase.from('scores').insert({
                ...payload,
                mode: `${testMode} ${testLimit}`
              })
            }
          }
        }
      } catch (e) {
        console.warn('Cloud sync issue', e)
      }

      return finalResults
    },
    [pb, testHistory, testMode, testLimit]
  )

  const clearAllData = useCallback(async () => {
    if (window.api && window.api.data) {
      await window.api.data.set('pb', 0)
      await window.api.data.set('history', [])
      setPb(0)
      setTestHistory([])
    }
  }, [])

  const resetSession = useCallback(() => {
    setIsFinished(false)
    setResults({ wpm: 0, rawWpm: 0, accuracy: 0, errors: 0, duration: 0 })
  }, [])

  return {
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
  }
}
