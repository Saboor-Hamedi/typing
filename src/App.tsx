import { useState } from 'react'
import TitleBar from './components/TitleBar'
import Sidebar from './components/Sidebar'
import TypingTest from './components/typing/TypingTest'
import DashboardView from './components/views/DashboardView'
import HistoryView from './components/views/HistoryView'
import SettingsView from './components/views/SettingsView'
import type { View } from './types'

export default function App() {
  const [view, setView] = useState<View>('type')

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-bg text-text">
      <div className="ambient">
        <div className="ambient-grid" />
      </div>

      <TitleBar />

      <div className="relative z-10 flex min-h-0 flex-1">
        <Sidebar view={view} onChange={setView} />

        <main className="relative min-w-0 flex-1 overflow-y-auto">
          <div
            key={view}
            className="fade-up mx-auto flex min-h-full w-full flex-col px-6 py-8 sm:px-10"
          >
            {view === 'type' && (
              <div className="flex flex-1 items-center justify-center">
                <TypingTest onNavigateHistory={() => setView('history')} />
              </div>
            )}
            {view === 'dashboard' && <DashboardView onStart={() => setView('type')} />}
            {view === 'history' && <HistoryView />}
            {view === 'settings' && <SettingsView />}
          </div>
        </main>
      </div>
    </div>
  )
}
