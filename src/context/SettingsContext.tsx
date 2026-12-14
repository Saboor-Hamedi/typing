import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react'
import { DEFAULT_SETTINGS, type CrtBrightness, type CrtPhosphor, type Settings } from '../types'
import { loadAllSettings, persistAllSettings } from '../lib/api'
import { normalizeLightingMode } from '../lib/lighting'
import { normalizeThemeId } from '../lib/themes'
import { normalizeComputerStyle, normalizeKeyboardStyle } from '../lib/workstation'

declare global {
  interface Window {
    __TZ_INITIAL_SETTINGS__?: Partial<Settings>
  }
}

interface SettingsContextValue {
  settings: Settings
  loaded: boolean
  update: (patch: Partial<Settings>) => void
  reset: () => void
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

function normalizePhosphor(value: unknown): CrtPhosphor {
  return value === 'amber' || value === 'ice' ? value : 'emerald'
}

function normalizeBrightness(value: unknown): CrtBrightness {
  return value === 'bright' || value === 'soft' ? value : 'normal'
}

function mergeSettings(base: Settings, partial: Partial<Settings>): Settings {
  return {
    ...base,
    ...partial,
    theme: normalizeThemeId(partial.theme ?? base.theme),
    keyboardLighting: normalizeLightingMode(partial.keyboardLighting ?? base.keyboardLighting),
    crtPhosphor: normalizePhosphor(partial.crtPhosphor ?? base.crtPhosphor),
    crtBrightness: normalizeBrightness(partial.crtBrightness ?? base.crtBrightness),
    computerStyle: normalizeComputerStyle(partial.computerStyle ?? base.computerStyle),
    keyboardStyle: normalizeKeyboardStyle(partial.keyboardStyle ?? base.keyboardStyle),
    showHands: typeof partial.showHands === 'boolean' ? partial.showHands : base.showHands
  }
}

function readBootstrappedSettings(): Settings {
  if (typeof window !== 'undefined' && window.__TZ_INITIAL_SETTINGS__) {
    return mergeSettings(DEFAULT_SETTINGS, window.__TZ_INITIAL_SETTINGS__)
  }
  return DEFAULT_SETTINGS
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => readBootstrappedSettings())
  const [loaded, setLoaded] = useState(false)
  const settingsRef = useRef(settings)
  settingsRef.current = settings

  useEffect(() => {
    let cancelled = false
    loadAllSettings()
      .then((partial) => {
        if (cancelled) return
        setSettings((prev) => mergeSettings(prev, partial))
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Apply theme attribute synchronously before paint so theme changes feel instant
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = settings.theme
  }, [settings.theme])

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = mergeSettings(prev, patch)
      settingsRef.current = next
      void persistAllSettings(next)
      return next
    })
  }, [])

  const reset = useCallback(() => {
    settingsRef.current = DEFAULT_SETTINGS
    setSettings(DEFAULT_SETTINGS)
    void persistAllSettings(DEFAULT_SETTINGS)
  }, [])

  const value = useMemo(
    () => ({ settings, loaded, update, reset }),
    [settings, loaded, update, reset]
  )

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider')
  return ctx
}
