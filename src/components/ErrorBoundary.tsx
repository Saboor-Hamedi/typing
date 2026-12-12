import { Component, type ErrorInfo, type ReactNode } from 'react'
import { RefreshCw } from 'lucide-react'

interface ErrorBoundaryProps {
  children: ReactNode
  onError: (error: unknown, detail?: string) => void
}

interface ErrorBoundaryState {
  failed: boolean
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false }

  static getDerivedStateFromError(_error: unknown): ErrorBoundaryState {
    return { failed: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    this.props.onError(error, info.componentStack ?? undefined)
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <div
        role="alert"
        className="mx-auto mt-8 w-full max-w-md rounded-xl border border-error/20 bg-error/[0.04] p-4 text-center"
      >
        <p className="text-sm font-semibold text-text">This view could not load.</p>
        <p className="mt-1 text-xs text-sub">
          The issue is in Diagnostics. The rest of the app is still available.
        </p>
        <button className="btn mt-3" onClick={() => this.setState({ failed: false })}>
          <RefreshCw size={13} /> Try again
        </button>
      </div>
    )
  }
}
