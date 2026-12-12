import { Minus, Square, X } from 'lucide-react'
import { useGlobalErrors } from '../context/ErrorContext'
import { isTauri } from '../lib/api'
import DiagnosticsButton from './DiagnosticsButton'
import UpdateButton from './UpdateButton'

async function windowAction(
  action: 'minimize' | 'toggle' | 'close',
  reportError: (error: unknown, source?: string) => void
) {
  if (!isTauri()) return
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    const win = getCurrentWindow()
    if (action === 'minimize') await win.minimize()
    else if (action === 'toggle') await win.toggleMaximize()
    else await win.close()
  } catch (error) {
    reportError(error, 'window')
  }
}

function LogoMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect
        x="2"
        y="4"
        width="20"
        height="16"
        rx="4"
        stroke="currentColor"
        strokeWidth="1.7"
        opacity="0.5"
      />
      <path d="M6 10h4M6 14h7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <path
        d="M16 9l2.5 3-2.5 3"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function TitleBar() {
  const { reportError } = useGlobalErrors()

  return (
    <div className="relative z-20 flex h-10 shrink-0 select-none items-center justify-between border-b border-line/70 bg-gradient-to-r from-bg/80 via-surface/60 to-bg/80 backdrop-blur">
      <div
        data-tauri-drag-region
        onDoubleClick={() => void windowAction('toggle', reportError)}
        className="absolute inset-0"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-accent/30 to-transparent" />
      <div className="pointer-events-none relative flex items-center gap-2.5 pl-3.5 text-sub sm:pl-4">
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <LogoMark />
        </span>
        <span className="font-sans text-[11px] font-semibold tracking-[0.18em] text-text/90 sm:text-[12px]">
          TYPINGZONE
        </span>
      </div>

      <div className="relative flex items-center gap-1 pr-2">
        <DiagnosticsButton />
        <UpdateButton />
        <button
          className="flex h-8 w-9 items-center justify-center rounded-md text-sub transition-colors hover:bg-elevated hover:text-text"
          onClick={() => void windowAction('minimize', reportError)}
          aria-label="Minimize"
        >
          <Minus size={15} />
        </button>
        <button
          className="flex h-8 w-9 items-center justify-center rounded-md text-sub transition-colors hover:bg-elevated hover:text-text"
          onClick={() => void windowAction('toggle', reportError)}
          aria-label="Maximize"
        >
          <Square size={12} />
        </button>
        <button
          className="flex h-8 w-9 items-center justify-center rounded-md text-sub transition-colors hover:bg-error hover:text-white"
          onClick={() => void windowAction('close', reportError)}
          aria-label="Close"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  )
}
