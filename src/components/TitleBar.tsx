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
      <div className="pointer-events-none relative flex items-center pl-3.5 sm:pl-4">
        <img
          src="/assets/branding/typez.png"
          alt="TypeZ"
          draggable={false}
          className="h-[38px] w-[88px] object-contain"
        />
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
