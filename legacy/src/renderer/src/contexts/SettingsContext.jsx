/**
 * SettingsContext
 *
 * Purpose:
 * - Centralizes user-configurable settings (test mode/limit, visual toggles, ghost speed).
 *
 * Persistence Strategy:
 * - Reads from/writes to both `localStorage` (web) and Electron `settings` store (desktop).
 * - Defers writes until initial load completes to prevent clobbering existing settings.
 *
 * API Surface:
 * - Exposes safe setters that validate/normalize values (e.g., `updateTestMode`, `updateTestLimit`).
 * - Provides `isSmoothCaret` toggle that directly controls caret animation behavior.
 */
import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import { GAME, STORAGE_KEYS } from '../constants'

const safeParse = (key, fallback) => {
  const saved = localStorage.getItem(key)
  if (saved === null) return fallback
  try {
    return JSON.parse(saved)
  } catch (e) {
    // If parse fails (e.g. raw string "beginner"), return the raw string if likely valid, or fallback
    return saved
  }
}

const SettingsContext = createContext(null)

/**
 * Settings Provider Component
 * Manages all app settings (test mode, limits, toggles, etc.)
 */
export const SettingsProvider = ({ children }) => {
  // Test configuration
  const [testMode, setTestMode] = useState(() => {
    return localStorage.getItem(STORAGE_KEYS.TEST_MODE) || GAME.DEFAULT_MODE
  })

  const [testLimit, setTestLimit] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.TEST_LIMIT)
    return saved ? Number(saved) : GAME.DEFAULT_LIMIT
  })

  // Visual settings
  const [isChameleonEnabled, setIsChameleonEnabled] = useState(() => {
    return safeParse(STORAGE_KEYS.CHAMELEON_ENABLED, true)
  })

  const [isKineticEnabled, setIsKineticEnabled] = useState(() => {
    return safeParse(STORAGE_KEYS.KINETIC_ENABLED, false)
  })

  const [isSmoothCaret, setIsSmoothCaret] = useState(() => {
    return safeParse(STORAGE_KEYS.SMOOTH_CARET, false)
  })

  const [caretStyle, setCaretStyle] = useState(() => {
    return localStorage.getItem('caretStyle') || 'bar'
  })

  const [isFireCaretEnabled, setIsFireCaretEnabled] = useState(() => {
    return safeParse('isFireCaretEnabled', false)
  })

  const [isErrorFeedbackEnabled, setIsErrorFeedbackEnabled] = useState(() => {
    return safeParse('isErrorFeedbackEnabled', true)
  })

  const [isErrorUnderlineEnabled, setIsErrorUnderlineEnabled] = useState(() => {
    return safeParse('isErrorUnderlineEnabled', true)
  })

  const [isGhostEnabled, setIsGhostEnabled] = useState(() => {
    return safeParse('isGhostEnabled', false)
  })

  const [ghostSpeed, setGhostSpeed] = useState(() => {
    const saved = localStorage.getItem('ghostSpeed')
    return saved ? Number(saved) : 1.0
  })

  const [isSoundEnabled, setIsSoundEnabled] = useState(() => {
    return safeParse('isSoundEnabled', true)
  })

  const [isHallEffect, setIsHallEffect] = useState(() => {
    return safeParse('isHallEffect', true)
  })

  const [soundProfile, setSoundProfile] = useState(() => {
    return localStorage.getItem(STORAGE_KEYS.SOUND_PROFILE) || 'asmr'
  })

  // Start with relatively quiet volume so we don't blast ears
  const [soundVolume, setSoundVolume] = useState(() => {
    const saved = localStorage.getItem('soundVolume')
    const parsed = saved !== null ? Number(saved) : 0.6
    return isNaN(parsed) || !isFinite(parsed) ? 0.6 : parsed
  })

  // New: Word Completion Sound Preference
  const [correctWordSound, setCorrectWordSound] = useState(() => {
    return safeParse('correctWordSound', 'ting')
  })

  const [isKeyboardOverlayEnabled, setIsKeyboardOverlayEnabled] = useState(() => {
    return safeParse('isKeyboardOverlayEnabled', false)
  })

  const [isBurstGaugeEnabled, setIsBurstGaugeEnabled] = useState(() => {
    return safeParse('isBurstGaugeEnabled', true)
  })

  const [isOvertakeFlashEnabled, setIsOvertakeFlashEnabled] = useState(() => {
    return safeParse('isOvertakeFlashEnabled', true)
  })

  const [keyboardOpacity, setKeyboardOpacity] = useState(() => {
    return safeParse('keyboardOpacity', 0.65)
  })

  const [isKeyboardExpanded, setIsKeyboardExpanded] = useState(() => {
    return safeParse('isKeyboardExpanded', true)
  })

  const [isCenteredScrolling, setIsCenteredScrolling] = useState(() => {
    return safeParse(STORAGE_KEYS.CENTERED_SCROLLING, true)
  })

  const [hasPunctuation, setHasPunctuation] = useState(() => {
    return safeParse(STORAGE_KEYS.HAS_PUNCTUATION, false)
  })

  const [hasNumbers, setHasNumbers] = useState(() => {
    return safeParse(STORAGE_KEYS.HAS_NUMBERS, false)
  })

  const [hasCaps, setHasCaps] = useState(() => {
    return safeParse(STORAGE_KEYS.HAS_CAPS, false)
  })

  const [isSentenceMode, setIsSentenceMode] = useState(() => {
    return safeParse('isSentenceMode', false)
  })

  const [difficulty, setDifficulty] = useState(() => {
    return localStorage.getItem('difficulty') || 'intermediate'
  })

  // UI state
  const [isZenMode, setIsZenMode] = useState(false)

  const [isSettingsLoaded, setIsSettingsLoaded] = useState(false)

  // Load settings from electron-store on mount
  useEffect(() => {
    const loadSettings = async () => {
      if (window.api?.settings) {
        const [
          savedMode,
          savedLimit,
          savedChameleon,
          savedKinetic,
          savedSmooth,
          savedCaretStyle,
          savedFire,
          savedErrorFeedback,
          savedErrorUnderline,
          savedSound,
          savedHall,
          savedProfile,
          savedSoundVolume,
          savedCorrectSound,
          savedKeyboardOverlay,
          savedBurstGauge,
          savedOvertakeFlash,
          savedKeyboardOpacity,
          savedKeyboardExpanded,
          savedCentered,
          savedPunctuation,
          savedNumbers,
          savedCaps,
          savedSentenceMode,
          savedDifficulty
        ] = await Promise.all([
          window.api.settings.get(STORAGE_KEYS.SETTINGS.TEST_MODE),
          window.api.settings.get(STORAGE_KEYS.SETTINGS.TEST_LIMIT),
          window.api.settings.get(STORAGE_KEYS.SETTINGS.CHAMELEON),
          window.api.settings.get(STORAGE_KEYS.SETTINGS.KINETIC),
          window.api.settings.get(STORAGE_KEYS.SETTINGS.SMOOTH_CARET),
          window.api.settings.get('caretStyle'),
          window.api.settings.get('isFireCaretEnabled'),
          window.api.settings.get('isErrorFeedbackEnabled'),
          window.api.settings.get('isErrorUnderlineEnabled'),
          window.api.settings.get('isSoundEnabled'),
          window.api.settings.get('isHallEffect'),
          window.api.settings.get(STORAGE_KEYS.SETTINGS.SOUND_PROFILE),
          window.api.settings.get('soundVolume'),
          window.api.settings.get('correctWordSound'),
          window.api.settings.get('isKeyboardOverlayEnabled'),
          window.api.settings.get('isBurstGaugeEnabled'),
          window.api.settings.get('isOvertakeFlashEnabled'),
          window.api.settings.get('keyboardOpacity'),
          window.api.settings.get('isKeyboardExpanded'),
          window.api.settings.get(STORAGE_KEYS.SETTINGS.CENTERED_SCROLLING),
          window.api.settings.get(STORAGE_KEYS.SETTINGS.HAS_PUNCTUATION),
          window.api.settings.get(STORAGE_KEYS.SETTINGS.HAS_NUMBERS),
          window.api.settings.get(STORAGE_KEYS.SETTINGS.HAS_CAPS),
          window.api.settings.get('isSentenceMode'),
          window.api.settings.get('difficulty')
        ])

        if (savedMode) setTestMode(savedMode)
        if (savedLimit) setTestLimit(savedLimit)
        if (savedChameleon !== undefined) setIsChameleonEnabled(savedChameleon)
        if (savedKinetic !== undefined) setIsKineticEnabled(savedKinetic)
        if (savedSmooth !== undefined) setIsSmoothCaret(savedSmooth)
        if (savedCaretStyle) setCaretStyle(savedCaretStyle)
        if (savedFire !== undefined) setIsFireCaretEnabled(savedFire)
        if (savedErrorFeedback !== undefined) setIsErrorFeedbackEnabled(savedErrorFeedback)
        if (savedErrorUnderline !== undefined) setIsErrorUnderlineEnabled(savedErrorUnderline)
        if (savedSound !== undefined) setIsSoundEnabled(savedSound)
        if (savedHall !== undefined) setIsHallEffect(savedHall)
        if (savedProfile) setSoundProfile(savedProfile)
        if (savedSoundVolume !== undefined) setSoundVolume(savedSoundVolume)
        if (savedCorrectSound) setCorrectWordSound(savedCorrectSound)
        if (savedKeyboardOverlay !== undefined) setIsKeyboardOverlayEnabled(savedKeyboardOverlay)
        if (savedBurstGauge !== undefined) setIsBurstGaugeEnabled(savedBurstGauge)
        if (savedOvertakeFlash !== undefined) setIsOvertakeFlashEnabled(savedOvertakeFlash)
        if (savedKeyboardOpacity !== undefined) setKeyboardOpacity(savedKeyboardOpacity)
        if (savedKeyboardExpanded !== undefined) setIsKeyboardExpanded(savedKeyboardExpanded)
        if (savedCentered !== undefined) setIsCenteredScrolling(savedCentered)
        if (savedPunctuation !== undefined) setHasPunctuation(savedPunctuation)
        if (savedNumbers !== undefined) setHasNumbers(savedNumbers)
        if (savedCaps !== undefined) setHasCaps(savedCaps)
        if (savedSentenceMode !== undefined) setIsSentenceMode(savedSentenceMode)
        if (savedDifficulty) setDifficulty(savedDifficulty)
      }
      setIsSettingsLoaded(true)
    }
    loadSettings()
  }, [])

  // Persist settings changes
  useEffect(() => {
    if (!isSettingsLoaded) return

    // Save to localStorage (immediate, no debounce needed - it's fast)
    localStorage.setItem(STORAGE_KEYS.TEST_MODE, testMode)
    localStorage.setItem(STORAGE_KEYS.TEST_LIMIT, testLimit)
    localStorage.setItem(STORAGE_KEYS.CHAMELEON_ENABLED, isChameleonEnabled)
    localStorage.setItem(STORAGE_KEYS.KINETIC_ENABLED, isKineticEnabled)
    localStorage.setItem(STORAGE_KEYS.SMOOTH_CARET, isSmoothCaret)
    localStorage.setItem('isGhostEnabled', isGhostEnabled)
    localStorage.setItem('ghostSpeed', ghostSpeed)
    localStorage.setItem('caretStyle', caretStyle)
    localStorage.setItem('isFireCaretEnabled', isFireCaretEnabled)
    localStorage.setItem('isErrorFeedbackEnabled', isErrorFeedbackEnabled)
    localStorage.setItem('isErrorUnderlineEnabled', isErrorUnderlineEnabled)
    localStorage.setItem('isSoundEnabled', isSoundEnabled)
    localStorage.setItem('isHallEffect', isHallEffect)
    localStorage.setItem(STORAGE_KEYS.SOUND_PROFILE, soundProfile)
    localStorage.setItem('soundVolume', soundVolume)
    localStorage.setItem(STORAGE_KEYS.CENTERED_SCROLLING, isCenteredScrolling)
    localStorage.setItem(STORAGE_KEYS.HAS_PUNCTUATION, hasPunctuation)
    localStorage.setItem(STORAGE_KEYS.HAS_NUMBERS, hasNumbers)
    localStorage.setItem(STORAGE_KEYS.HAS_CAPS, hasCaps)
    localStorage.setItem('isSentenceMode', isSentenceMode)
    localStorage.setItem('difficulty', difficulty)
    localStorage.setItem('correctWordSound', JSON.stringify(correctWordSound))
    localStorage.setItem('isKeyboardOverlayEnabled', isKeyboardOverlayEnabled)
    localStorage.setItem('isBurstGaugeEnabled', isBurstGaugeEnabled)
    localStorage.setItem('isOvertakeFlashEnabled', isOvertakeFlashEnabled)
    localStorage.setItem('keyboardOpacity', keyboardOpacity)
    localStorage.setItem('isKeyboardExpanded', isKeyboardExpanded)

    // Debounce electron-store writes (reduces I/O)
    if (window.api?.settings) {
      const timer = setTimeout(() => {
        window.api.settings.set(STORAGE_KEYS.SETTINGS.TEST_MODE, testMode)
        window.api.settings.set(STORAGE_KEYS.SETTINGS.TEST_LIMIT, testLimit)
        window.api.settings.set(STORAGE_KEYS.SETTINGS.CHAMELEON, isChameleonEnabled)
        window.api.settings.set(STORAGE_KEYS.SETTINGS.KINETIC, isKineticEnabled)
        window.api.settings.set(STORAGE_KEYS.SETTINGS.SMOOTH_CARET, isSmoothCaret)
        window.api.settings.set('isGhostEnabled', isGhostEnabled)
        window.api.settings.set('ghostSpeed', ghostSpeed)
        window.api.settings.set('caretStyle', caretStyle)
        window.api.settings.set('isFireCaretEnabled', isFireCaretEnabled)
        window.api.settings.set('isErrorFeedbackEnabled', isErrorFeedbackEnabled)
        window.api.settings.set('isErrorUnderlineEnabled', isErrorUnderlineEnabled)
        window.api.settings.set('isSoundEnabled', isSoundEnabled)
        window.api.settings.set('isHallEffect', isHallEffect)
        window.api.settings.set(STORAGE_KEYS.SETTINGS.SOUND_PROFILE, soundProfile)
        window.api.settings.set('soundVolume', soundVolume)
        window.api.settings.set(STORAGE_KEYS.SETTINGS.CENTERED_SCROLLING, isCenteredScrolling)
        window.api.settings.set(STORAGE_KEYS.SETTINGS.HAS_PUNCTUATION, hasPunctuation)
        window.api.settings.set(STORAGE_KEYS.SETTINGS.HAS_NUMBERS, hasNumbers)
        window.api.settings.set(STORAGE_KEYS.SETTINGS.HAS_CAPS, hasCaps)
        window.api.settings.set('isSentenceMode', isSentenceMode)
        window.api.settings.set('difficulty', difficulty)
        window.api.settings.set('correctWordSound', correctWordSound)
        window.api.settings.set('isKeyboardOverlayEnabled', isKeyboardOverlayEnabled)
        window.api.settings.set('isBurstGaugeEnabled', isBurstGaugeEnabled)
        window.api.settings.set('isOvertakeFlashEnabled', isOvertakeFlashEnabled)
        window.api.settings.set('keyboardOpacity', keyboardOpacity)
        window.api.settings.set('isKeyboardExpanded', isKeyboardExpanded)
      }, 500) // 500ms debounce

      return () => clearTimeout(timer)
    }
  }, [
    testMode,
    testLimit,
    isChameleonEnabled,
    isKineticEnabled,
    isSmoothCaret,
    isGhostEnabled,
    ghostSpeed,
    caretStyle,
    isFireCaretEnabled,
    isErrorFeedbackEnabled,
    isErrorUnderlineEnabled,
    isSoundEnabled,
    isHallEffect,
    soundProfile,
    soundVolume,
    isCenteredScrolling,
    hasPunctuation,
    hasNumbers,
    hasCaps,
    isSentenceMode,
    isKeyboardOverlayEnabled,
    isBurstGaugeEnabled,
    isOvertakeFlashEnabled,
    keyboardOpacity,
    isKeyboardExpanded,
    isSettingsLoaded
  ])

  /**
   * Update test mode and set appropriate default limit
   * @param {string} mode - 'time' or 'words'
   */
  const updateTestMode = useCallback((mode) => {
    setTestMode(mode)
    // Set default limit for the mode
    if (mode === 'time') {
      setTestLimit(30) // Default to 30 seconds per user request
    } else {
      setTestLimit(25) // Default to 25 words per user request
    }
  }, [])

  /**
   * Update test limit with validation
   * @param {number} limit - New test limit
   */
  const updateTestLimit = useCallback(
    (limit) => {
      const validLimits = testMode === 'time' ? GAME.TIME_LIMITS : GAME.WORD_LIMITS
      if (validLimits.includes(limit)) {
        setTestLimit(limit)
      }
    },
    [testMode]
  )

  const value = useMemo(
    () => ({
      // Test configuration
      testMode,
      testLimit,
      setTestMode: updateTestMode,
      setTestLimit: updateTestLimit,

      // Visual settings
      isChameleonEnabled,
      setIsChameleonEnabled,
      isKineticEnabled,
      setIsKineticEnabled,
      isSmoothCaret,
      setIsSmoothCaret,
      isGhostEnabled,
      setIsGhostEnabled,
      ghostSpeed,
      setGhostSpeed,
      caretStyle,
      setCaretStyle,
      isErrorFeedbackEnabled,
      setIsErrorFeedbackEnabled,
      isErrorUnderlineEnabled,
      setIsErrorUnderlineEnabled,
      isSoundEnabled,
      setIsSoundEnabled,
      isHallEffect,
      setIsHallEffect,
      soundProfile,
      setSoundProfile,
      soundVolume,
      setSoundVolume,
      correctWordSound,
      setCorrectWordSound,
      isKeyboardOverlayEnabled,
      setIsKeyboardOverlayEnabled,
      isBurstGaugeEnabled,
      setIsBurstGaugeEnabled,
      isOvertakeFlashEnabled,
      setIsOvertakeFlashEnabled,
      keyboardOpacity,
      setKeyboardOpacity,
      isKeyboardExpanded,
      setIsKeyboardExpanded,
      isCenteredScrolling,
      setIsCenteredScrolling,
      hasPunctuation,
      setHasPunctuation,
      hasNumbers,
      setHasNumbers,
      hasCaps,
      setHasCaps,
      isSentenceMode,
      setIsSentenceMode,
      difficulty,
      setDifficulty,
      isFireCaretEnabled,
      setIsFireCaretEnabled,

      // UI state
      isZenMode,
      setIsZenMode,

      // Loading state
      isSettingsLoaded
    }),
    [
      testMode,
      testLimit,
      updateTestMode,
      updateTestLimit,
      isChameleonEnabled,
      isKineticEnabled,
      isSmoothCaret,
      isGhostEnabled,
      ghostSpeed,
      caretStyle,
      isFireCaretEnabled,
      isErrorFeedbackEnabled,
      isErrorUnderlineEnabled,
      isSoundEnabled,
      isHallEffect,
      soundProfile,
      soundVolume,
      isKeyboardOverlayEnabled,
      isBurstGaugeEnabled,
      isOvertakeFlashEnabled,
      keyboardOpacity,
      isKeyboardExpanded,
      isCenteredScrolling,
      hasPunctuation,
      hasNumbers,
      hasCaps,
      isSentenceMode,
      difficulty,
      correctWordSound,
      isZenMode,
      isSettingsLoaded
    ]
  )

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

/**
 * Hook to access settings context
 * @returns {Object} Settings context value
 * @throws {Error} If used outside SettingsProvider
 */
export const useSettings = () => {
  const context = useContext(SettingsContext)
  if (!context) {
    throw new Error('useSettings must be used within SettingsProvider')
  }
  return context
}
