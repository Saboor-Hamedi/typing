import { useEffect, useState } from 'react'
import ErrorBoundary from './components/ErrorBoundary'
import TitleBar from './components/TitleBar'
import Sidebar from './components/Sidebar'
import ShortcutsSheet from './components/ShortcutsSheet'
import TypingTest from './components/typing/TypingTest'
import DashboardView from './components/views/DashboardView'
import GamesView from './components/views/GamesView'
import HistoryView from './components/views/HistoryView'
import LessonsView from './components/views/LessonsView'
import LevelsView from './components/views/LevelsView'
import ProfileView from './components/views/ProfileView'
import SettingsView from './components/views/SettingsView'
import { useSettings } from './context/SettingsContext'
import { useGlobalErrors } from './context/ErrorContext'
import type { LessonDefinition } from './lib/lessons'
import type { LevelDefinition } from './lib/levels'
import { playClick } from './lib/sound'
import type { View } from './types'

export default function App() {
  const [view, setView] = useState<View>('type')
  const [activeLevel, setActiveLevel] = useState<LevelDefinition | null>(null)
  const [activeLesson, setActiveLesson] = useState<LessonDefinition | null>(null)
  const [weakDrillKeys, setWeakDrillKeys] = useState<string[] | null>(null)
  const [missedDrillWords, setMissedDrillWords] = useState<string[] | null>(null)
  const [zen, setZen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const { settings, update } = useSettings()
  const { reportError, hasError } = useGlobalErrors()
  const zenActive = zen && (view === 'type' || view === 'games')

  const navigate = (next: View) => {
    setActiveLevel(null)
    setActiveLesson(null)
    setWeakDrillKeys(null)
    setMissedDrillWords(null)
    setZen(false)
    setView(next)
  }

  const openLevel = (level: LevelDefinition) => {
    setActiveLesson(null)
    setWeakDrillKeys(null)
    setMissedDrillWords(null)
    setActiveLevel(level)
    setView('type')
  }

  const openLesson = (lesson: LessonDefinition) => {
    setActiveLevel(null)
    setWeakDrillKeys(null)
    setMissedDrillWords(null)
    setActiveLesson(lesson)
    setZen(false)
    setView('type')
  }

  const startWeakDrill = (keys: string[]) => {
    if (!keys.length) return
    setActiveLevel(null)
    setActiveLesson(null)
    setMissedDrillWords(null)
    setWeakDrillKeys(keys)
    setZen(false)
    setView('type')
  }

  const startMissedWordsDrill = (words: string[]) => {
    if (!words.length) return
    setActiveLevel(null)
    setActiveLesson(null)
    setWeakDrillKeys(null)
    setMissedDrillWords(words)
    setZen(false)
    setView('type')
  }

  useEffect(() => {
    if (hasError) setZen(false)
  }, [hasError])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && zenActive) {
        event.preventDefault()
        event.stopPropagation()
        setZen(false)
        return
      }
      if (!(event.ctrlKey || event.metaKey)) return
      const key = event.key.toLowerCase()
      if (key === 'p') {
        // Block WebView2/browser default print dialog
        event.preventDefault()
        event.stopPropagation()
        return
      }
      if (event.key === '?' || event.code === 'Slash') {
        event.preventDefault()
        event.stopPropagation()
        setShortcutsOpen((open) => !open)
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
        if (!zen && view !== 'type' && view !== 'games') {
          setActiveLevel(null)
          setActiveLesson(null)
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
        setActiveLesson(null)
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
  }, [
    settings.sound,
    settings.soundVolume,
    settings.soundProfile,
    settings.blindMode,
    update,
    view,
    zen,
    zenActive
  ])

  const typingKey = activeLevel
    ? `level-${activeLevel.level}`
    : activeLesson
      ? `lesson-${activeLesson.id}`
      : missedDrillWords
        ? `missed-${missedDrillWords.join(',')}`
        : weakDrillKeys
          ? `weak-${weakDrillKeys.join('')}`
          : 'free'

  const toggleZen = () => {
    if (!zen && view !== 'type' && view !== 'games') {
      setActiveLevel(null)
      setActiveLesson(null)
      setView('type')
    }
    setZen((current) => !current)
  }

  return (
    <div className="island-shell-bg relative flex h-screen w-screen flex-col overflow-hidden text-text">
      <div className="ambient">
        <div className="ambient-grid" />
      </div>

      {!zenActive && <TitleBar />}

      <ShortcutsSheet open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        <main
          className={`relative min-h-0 min-w-0 flex-1 ${
            zenActive
              ? 'm-0 rounded-none'
              : 'island-stage mx-2 mt-1.5 rounded-2xl sm:mx-2.5 sm:mt-2'
          } ${view === 'type' || view === 'games' ? 'overflow-hidden' : 'overflow-y-auto overflow-x-hidden'}`}
        >
          <ErrorBoundary
            key={view}
            onError={(error, detail) => reportError(error, 'react', detail)}
          >
            <div
              className={`fade-up mx-auto flex ${
                view === 'type' || view === 'games' ? 'h-full min-h-0' : 'min-h-full'
              } w-full flex-col ${
                zenActive && view === 'type'
                  ? 'justify-center px-4 py-4 sm:px-8'
                  : view === 'games'
                    ? 'p-2.5 sm:p-3.5'
                    : view === 'type'
                      ? 'px-2.5 py-1.5 sm:px-5 sm:py-2 lg:px-7 lg:py-2'
                      : 'px-4 py-5 sm:px-6 sm:py-6 lg:px-9 lg:py-7'
              }`}
            >
              {view === 'type' && (
                <div className="flex min-h-0 flex-1 flex-col items-center justify-stretch">
                  <TypingTest
                    key={typingKey}
                    onNavigateHistory={() => navigate('history')}
                    level={activeLevel}
                    onExitLevel={() => navigate('levels')}
                    onStartLevel={openLevel}
                    lesson={activeLesson}
                    onExitLesson={() => navigate('lessons')}
                    onStartLesson={openLesson}
                    weakKeys={weakDrillKeys}
                    onExitWeakKeys={() => setWeakDrillKeys(null)}
                    missedWordsDrill={missedDrillWords}
                    onDrillMissedWords={startMissedWordsDrill}
                    onExitMissedWordsDrill={() => setMissedDrillWords(null)}
                    zen={zenActive}
                  />
                </div>
              )}
              {view === 'games' && <GamesView onOpenClassic={() => navigate('type')} />}
              {view === 'lessons' && <LessonsView onStartLesson={openLesson} />}
              {view === 'levels' && <LevelsView onPlay={openLevel} />}
              {view === 'dashboard' && (
                <DashboardView
                  onStart={() => navigate('type')}
                  onPracticeWeakKeys={startWeakDrill}
                  onPracticeMissedWords={startMissedWordsDrill}
                />
              )}
              {view === 'history' && <HistoryView />}
              {view === 'profile' && (
                <ProfileView
                  onOpenLevels={() => navigate('levels')}
                  onOpenGames={() => navigate('games')}
                  onPracticeWeakKeys={startWeakDrill}
                  onPracticeMissedWords={startMissedWordsDrill}
                />
              )}
              {view === 'settings' && <SettingsView />}
            </div>
          </ErrorBoundary>
        </main>

        {!zenActive && (
          <Sidebar
            view={view}
            onChange={navigate}
            onToggleZen={toggleZen}
            onOpenShortcuts={() => setShortcutsOpen(true)}
          />
        )}
      </div>
    </div>
  )
}
