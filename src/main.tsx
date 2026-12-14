import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import App from './App'
import { ErrorProvider } from './context/ErrorContext'
import { LevelProgressProvider } from './context/LevelProgressContext'
import { SettingsProvider } from './context/SettingsContext'
import './index.css'
import './components/typing/ComputerWorkstation.css'
import './components/typing/VirtualKeyboard.css'

function AppShell() {
  return (
    <SettingsProvider>
      <LevelProgressProvider>
        <App />
      </LevelProgressProvider>
    </SettingsProvider>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorProvider>
      <AppShell />
    </ErrorProvider>
  </StrictMode>
)
