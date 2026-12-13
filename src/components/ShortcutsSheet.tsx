/**
 * Subtle floating keyboard shortcuts popover toggled with Ctrl/⌘ + ?.
 * Uses a lightweight click-away layer without darkening the whole workspace.
 */

import { useEffect } from 'react'
import { X } from 'lucide-react'

interface ShortcutsSheetProps {
  open: boolean
  onClose: () => void
}

const GROUPS: { title: string; rows: [string, string][] }[] = [
  {
    title: 'test & games',
    rows: [
      ['tab', 'restart'],
      ['esc', 'pause / finish'],
      ['enter', 'start / next']
    ]
  },
  {
    title: 'view',
    rows: [
      ['ctrl .', 'zen mode'],
      ['ctrl ,', 'settings'],
      ['ctrl ?', 'shortcuts']
    ]
  },
  {
    title: 'typing',
    rows: [
      ['ctrl m', 'key sounds'],
      ['ctrl e', 'blind mode'],
      ['caps lock', 'sentence case']
    ]
  }
]

export default function ShortcutsSheet({ open, onClose }: ShortcutsSheetProps) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      const isToggle =
        (event.ctrlKey || event.metaKey) && (event.key === '?' || event.code === 'Slash')
      if (event.key === 'Escape' || isToggle) {
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-transparent"
      onClick={onClose}
      role="dialog"
      aria-modal="false"
      aria-label="Keyboard shortcuts"
    >
      <div
        className="pop-in fixed bottom-5 right-5 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-line/65 bg-surface/90 p-4 shadow-xl shadow-black/30 backdrop-blur-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
            Shortcuts · Ctrl ?
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="icon-btn !h-6 !w-6"
          >
            <X size={13} />
          </button>
        </div>

        <div className="mt-3 space-y-3">
          {GROUPS.map((group) => (
            <div key={group.title}>
              <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-faint">
                {group.title}
              </div>
              <div className="mt-1.5 grid grid-cols-1 gap-1">
                {group.rows.map(([key, action]) => (
                  <div key={key} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-sub">{action}</span>
                    <kbd className="shrink-0 rounded border border-line/70 bg-elevated/60 px-1.5 py-0.5 font-mono text-[10px] text-text">
                      {key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
