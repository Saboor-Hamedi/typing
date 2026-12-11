import { Minus, Square, X } from 'lucide-react'
import { isTauri } from '../lib/api'
import UpdateButton from './UpdateButton'

async function windowAction(action: 'minimize' | 'toggle' | 'close') {
  if (!isTauri()) return
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    const win = getCurrentWindow()
    if (action === 'minimize') await win.minimize()
    else if (action === 'toggle') await win.toggleMaximize()
    else await win.close()
  } catch (error) {
    console.error('window action failed', error)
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
  return (
    <div className="relative z-20 flex h-10 shrink-0 select-none items-center justify-between border-b border-line/70 bg-bg/60 backdrop-blur">
      <div
        data-tauri-drag-region
        onDoubleClick={() => void windowAction('toggle')}
        className="absolute inset-0"
      />
      <div className="pointer-events-none relative flex items-center gap-2.5 pl-4 text-sub">
        <span className="text-accent">
          <LogoMark />
        </span>
        <span className="font-sans text-[12px] font-semibold tracking-[0.16em] text-sub">
          TYPINGZONE
        </span>
      </div>

      <div className="relative flex items-center gap-1 pr-2">
        <UpdateButton />
        <button
          className="flex h-8 w-9 items-center justify-center rounded-md text-sub transition-colors hover:bg-elevated hover:text-text"
          onClick={() => void windowAction('minimize')}
          aria-label="Minimize"
        >
          <Minus size={15} />
        </button>
        <button
          className="flex h-8 w-9 items-center justify-center rounded-md text-sub transition-colors hover:bg-elevated hover:text-text"
          onClick={() => void windowAction('toggle')}
          aria-label="Maximize"
        >
          <Square size={12} />
        </button>
        <button
          className="flex h-8 w-9 items-center justify-center rounded-md text-sub transition-colors hover:bg-error hover:text-white"
          onClick={() => void windowAction('close')}
          aria-label="Close"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  )
}
