import { useEffect } from 'react'
import { X } from 'lucide-react'

interface ShortcutsSheetProps {
  open: boolean
  onClose: () => void
}

const GROUPS: { title: string; rows: [string, string][] }[] = [
  {
    title: 'test',
    rows: [
      ['tab', 'restart test'],
      ['esc', 'finish test'],
      ['enter', 'new test (results)'],
      ['backspace', 'delete character']
    ]
  },
  {
    title: 'view',
    rows: [
      ['ctrl .', 'zen mode'],
      ['ctrl ,', 'settings'],
      ['ctrl p', 'this panel']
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
      if (event.key === 'Escape' || (event.key.toLowerCase() === 'p' && (event.ctrlKey || event.metaKey))) {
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
    >
      <div
        className="pop-in w-full max-w-lg rounded-2xl border border-line/70 bg-surface/95 p-5 shadow-2xl shadow-black/50 sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
              shortcuts
            </p>
            <h2 className="mt-1 text-lg font-semibold text-text">Keyboard map</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="icon-btn"
          >
            <X size={15} />
          </button>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-3">
          {GROUPS.map((group) => (
            <div key={group.title}>
              <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-faint">
                {group.title}
              </div>
              <div className="mt-2 space-y-1.5">
                {group.rows.map(([key, action]) => (
                  <div key={key} className="flex items-baseline justify-between gap-2">
                    <kbd className="shrink-0 rounded border border-line bg-elevated/60 px-1.5 py-0.5 font-mono text-[10px] text-sub">
                      {key}
                    </kbd>
                    <span className="text-right text-[10px] text-faint">{action}</span>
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