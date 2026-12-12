import { Component, type ErrorInfo, type ReactNode } from 'react'
import { RefreshCw, ShieldAlert } from 'lucide-react'

interface ErrorBoundaryProps {
  children: ReactNode
  onError: (error: unknown, detail?: string) => void
}

interface ErrorBoundaryState {
  failed: boolean
  message: string
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false, message: '' }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      failed: true,
      message: error instanceof Error ? error.message : 'Something went wrong.'
    }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    this.props.onError(error, info.componentStack ?? undefined)
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <div className="flex h-screen w-screen items-center justify-center bg-bg p-8 text-text">
        <div className="card max-w-md p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-error/15 text-error">
            <ShieldAlert size={24} />
          </div>
          <h1 className="mt-4 text-lg font-semibold">The interface hit a snag</h1>
          <p className="mt-1 text-sm text-sub">
            Your data is safe. Reload the app to continue; the issue was added to diagnostics.
          </p>
          <p className="mt-3 rounded-lg bg-elevated/40 p-2 text-left text-[11px] text-faint">
            {this.state.message}
          </p>
          <button className="btn btn-accent mt-4" onClick={() => window.location.reload()}>
            <RefreshCw size={14} /> Reload app
          </button>
        </div>
      </div>
    )
  }
}
