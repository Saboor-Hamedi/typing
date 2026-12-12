import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react'
import type { IssueLevel, IssuePayload } from '../lib/issueBus'

export interface AppIssue {
  id: string
  level: IssueLevel
  message: string
  detail?: string
  source: string
  time: number
  count: number
}

interface ErrorContextValue {
  issues: AppIssue[]
  hasError: boolean
  hasWarning: boolean
  count: number
  reportError: (error: unknown, source?: string, detail?: string) => void
  reportWarning: (message: string, source?: string, detail?: string) => void
  reportInfo: (message: string, source?: string, detail?: string) => void
  dismiss: (id: string) => void
  clear: () => void
}

const ErrorContext = createContext<ErrorContextValue | null>(null)

function makeId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

function normalizeError(error: unknown): { message: string; detail?: string } {
  if (error instanceof Error) {
    return { message: error.message || error.name, detail: error.stack }
  }
  if (typeof error === 'string') return { message: error }
  try {
    return { message: JSON.stringify(error), detail: String(error) }
  } catch {
    return { message: String(error) }
  }
}

export function ErrorProvider({ children }: { children: ReactNode }) {
  const [issues, setIssues] = useState<AppIssue[]>([])

  const addIssue = useCallback(
    (level: IssueLevel, message: string, source = 'app', detail?: string) => {
      const safeMessage = message.trim() || 'Unknown issue'
      setIssues((previous) => {
        const existing = previous.findIndex(
          (issue) =>
            issue.level === level && issue.message === safeMessage && issue.source === source
        )
        if (existing >= 0) {
          const next = [...previous]
          const original = next[existing]
          next[existing] = {
            ...original,
            detail: detail ?? original.detail,
            time: Date.now(),
            count: original.count + 1
          }
          return next
        }
        return [
          {
            id: makeId(),
            level,
            message: safeMessage,
            detail,
            source,
            time: Date.now(),
            count: 1
          },
          ...previous
        ].slice(0, 50)
      })
    },
    []
  )

  const reportError = useCallback(
    (error: unknown, source = 'app', detail?: string) => {
      const normalized = normalizeError(error)
      addIssue('error', normalized.message, source, detail ?? normalized.detail)
    },
    [addIssue]
  )

  const reportWarning = useCallback(
    (message: string, source = 'app', detail?: string) => {
      addIssue('warning', message, source, detail)
    },
    [addIssue]
  )

  const reportInfo = useCallback(
    (message: string, source = 'app', detail?: string) => {
      addIssue('info', message, source, detail)
    },
    [addIssue]
  )

  const dismiss = useCallback((id: string) => {
    setIssues((previous) => previous.filter((issue) => issue.id !== id))
  }, [])

  const clear = useCallback(() => setIssues([]), [])

  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      reportError(event.error ?? event.message, 'window')
    }
    const onRejection = (event: PromiseRejectionEvent) => {
      reportError(event.reason, 'promise')
    }
    const onIssue = (event: Event) => {
      const payload = (event as CustomEvent<IssuePayload>).detail
      if (!payload?.message) return
      addIssue(payload.level, payload.message, payload.source ?? 'app', payload.detail)
    }

    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onRejection)
    window.addEventListener('tz:issue', onIssue)
    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
      window.removeEventListener('tz:issue', onIssue)
    }
  }, [addIssue, reportError])

  const value = useMemo<ErrorContextValue>(
    () => ({
      issues,
      hasError: issues.some((issue) => issue.level === 'error'),
      hasWarning: issues.some((issue) => issue.level === 'warning'),
      count: issues.length,
      reportError,
      reportWarning,
      reportInfo,
      dismiss,
      clear
    }),
    [issues, reportError, reportWarning, reportInfo, dismiss, clear]
  )

  return <ErrorContext.Provider value={value}>{children}</ErrorContext.Provider>
}

export function useGlobalErrors(): ErrorContextValue {
  const ctx = useContext(ErrorContext)
  if (!ctx) throw new Error('useGlobalErrors must be used within ErrorProvider')
  return ctx
}
