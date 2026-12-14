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
    <header className="relative z-30 mx-2.5 mt-2 shrink-0 select-none">
      <div className="island-bar relative flex h-10 items-center justify-between rounded-2xl px-1.5">
        <div
          data-tauri-drag-region
          onDoubleClick={() => void windowAction('toggle', reportError)}
          className="absolute inset-0 rounded-2xl"
        />
        <div className="pointer-events-none relative flex items-center pl-2 sm:pl-2.5">
          <img
            src="/assets/branding/typez.png"
            alt="TypeZ"
            draggable={false}
            className="h-[34px] w-[82px] object-contain"
          />
        </div>

        <div className="relative flex items-center gap-1 pr-0.5">
          <DiagnosticsButton />
          <UpdateButton />
          <div className="mx-0.5 h-4 w-px bg-line/70" />
          <button
            className="flex h-7 w-8 items-center justify-center rounded-lg text-sub transition-colors hover:bg-elevated/90 hover:text-text"
            onClick={() => void windowAction('minimize', reportError)}
            aria-label="Minimize"
          >
            <Minus size={14} />
          </button>
          <button
            className="flex h-7 w-8 items-center justify-center rounded-lg text-sub transition-colors hover:bg-elevated/90 hover:text-text"
            onClick={() => void windowAction('toggle', reportError)}
            aria-label="Maximize"
          >
            <Square size={11} />
          </button>
          <button
            className="flex h-7 w-8 items-center justify-center rounded-lg text-sub transition-colors hover:bg-error hover:text-white"
            onClick={() => void windowAction('close', reportError)}
            aria-label="Close"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </header>
  )
}
