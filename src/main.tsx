import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import App from './App'
import ErrorBoundary from './components/ErrorBoundary'
import { ErrorProvider, useGlobalErrors } from './context/ErrorContext'
import { LevelProgressProvider } from './context/LevelProgressContext'
import { SettingsProvider } from './context/SettingsContext'
import './index.css'

function AppShell() {
  const { reportError } = useGlobalErrors()
  return (
    <SettingsProvider>
      <LevelProgressProvider>
        <ErrorBoundary onError={(error, detail) => reportError(error, 'react', detail)}>
          <App />
        </ErrorBoundary>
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
