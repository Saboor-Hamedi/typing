import { useEffect, useState } from 'react'
import TitleBar from './components/TitleBar'
import Sidebar from './components/Sidebar'
import TypingTest from './components/typing/TypingTest'
import DashboardView from './components/views/DashboardView'
import HistoryView from './components/views/HistoryView'
import LevelsView from './components/views/LevelsView'
import SettingsView from './components/views/SettingsView'
import { useSettings } from './context/SettingsContext'
import type { LevelDefinition } from './lib/levels'
import { playClick } from './lib/sound'
import type { View } from './types'

export default function App() {
  const [view, setView] = useState<View>('type')
  const [activeLevel, setActiveLevel] = useState<LevelDefinition | null>(null)
  const [weakDrillKeys, setWeakDrillKeys] = useState<string[] | null>(null)
  const [zen, setZen] = useState(false)
  const { settings, update } = useSettings()
  const zenActive = zen && view === 'type'

  const navigate = (next: View) => {
    setActiveLevel(null)
    setWeakDrillKeys(null)
    setZen(false)
    setView(next)
  }

  const openLevel = (level: LevelDefinition) => {
    setWeakDrillKeys(null)
    setActiveLevel(level)
    setView('type')
  }

  const startWeakDrill = (keys: string[]) => {
    if (!keys.length) return
    setActiveLevel(null)
    setWeakDrillKeys(keys)
    setZen(false)
    setView('type')
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return
      const key = event.key.toLowerCase()
      if (key === 'p') {
        event.preventDefault()
        event.stopPropagation()
        return
      }
      if (key === 'm') {
        event.preventDefault()
        event.stopPropagation()
        const next = !settings.sound
        update({ sound: next })
        if (next) playClick('key', settings.soundVolume, settings.soundProfile)
        return
      }
      if (key === 'e') {
        event.preventDefault()
        event.stopPropagation()
        update({ blindMode: !settings.blindMode })
        return
      }
      if (key === '.' || event.code === 'Period') {
        event.preventDefault()
        event.stopPropagation()
        if (!zen && view !== 'type') {
          setActiveLevel(null)
          setView('type')
        }
        setZen(!zen)
        return
      }
      if (key === ',' || event.code === 'Comma') {
        event.preventDefault()
        event.stopPropagation()
        setZen(false)
        setActiveLevel(null)
        setView('settings')
      }
    }
    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault()
    }

    window.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('contextmenu', onContextMenu, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('contextmenu', onContextMenu, true)
    }
  }, [settings.sound, settings.soundVolume, settings.soundProfile, settings.blindMode, update, view, zen])

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-bg text-text">
      <div className="ambient">
        <div className="ambient-grid" />
      </div>

      {!zenActive && <TitleBar />}

      <div className="relative z-10 flex min-h-0 flex-1 flex-col-reverse sm:flex-row">
        {!zenActive && <Sidebar view={view} onChange={navigate} />}

        <main className="relative min-w-0 flex-1 overflow-y-auto">
          <div
            key={view}
            className={`fade-up mx-auto flex min-h-full w-full flex-col ${
              zenActive ? 'justify-center px-4 py-4 sm:px-8' : 'px-3.5 py-5 sm:px-6 sm:py-7 lg:px-10 lg:py-8'
            }`}
          >
            {view === 'type' && (
              <div className="flex flex-1 items-center justify-center">
                <TypingTest
                  key={
                    activeLevel
                      ? `level-${activeLevel.level}`
                      : weakDrillKeys
                        ? `weak-${weakDrillKeys.join('')}`
                        : 'free'
                  }
                  onNavigateHistory={() => navigate('history')}
                  level={activeLevel}
                  onExitLevel={() => navigate('levels')}
                  onStartLevel={openLevel}
                  weakKeys={weakDrillKeys}
                  onExitWeakKeys={() => setWeakDrillKeys(null)}
                  zen={zenActive}
                />
              </div>
            )}
            {view === 'levels' && <LevelsView onPlay={openLevel} />}
            {view === 'dashboard' && (
              <DashboardView
                onStart={() => navigate('type')}
                onPracticeWeakKeys={startWeakDrill}
              />
            )}
            {view === 'history' && <HistoryView />}
            {view === 'settings' && <SettingsView />}
          </div>
        </main>
      </div>
    </div>
  )
}
