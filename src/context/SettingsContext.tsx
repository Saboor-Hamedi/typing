import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react'
import { DEFAULT_SETTINGS, type Settings } from '../types'
import { loadAllSettings, persistAllSettings } from '../lib/api'
import { normalizeLightingMode } from '../lib/lighting'
import { normalizeThemeId } from '../lib/themes'

interface SettingsContextValue {
  settings: Settings
  loaded: boolean
  update: (patch: Partial<Settings>) => void
  reset: () => void
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => {
    try {
      const saved = localStorage.getItem('tz.theme')
      return saved ? { ...DEFAULT_SETTINGS, theme: normalizeThemeId(saved) } : DEFAULT_SETTINGS
    } catch {
      return DEFAULT_SETTINGS
    }
  })
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    loadAllSettings()
      .then((partial) => {
        if (cancelled) return
        setSettings((prev) => ({
          ...prev,
          ...partial,
          theme: normalizeThemeId(partial.theme ?? prev.theme),
          keyboardLighting: normalizeLightingMode(partial.keyboardLighting ?? prev.keyboardLighting)
        }))
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme
    try {
      localStorage.setItem('tz.theme', settings.theme)
    } catch {
      // ignore storage failures
    }
  }, [settings.theme])

  useEffect(() => {
    if (!loaded) return
    const timer = window.setTimeout(() => {
      void persistAllSettings(settings)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [settings, loaded])

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => ({ ...prev, ...patch }))
  }, [])

  const reset = useCallback(() => setSettings(DEFAULT_SETTINGS), [])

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
