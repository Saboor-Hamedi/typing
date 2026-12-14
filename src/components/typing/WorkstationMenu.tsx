/**
 * Visual Workstation & Keyboard switcher popover modeled after ProfileMenu.
 * Displays crisp studio photos for every computer model and interactive board
 * previews for every keyboard, staying open while clicking to audition live.
 * All selections persist cleanly into settings.json via SettingsContext.
 */

import { useEffect, useRef, useState } from 'react'
import { Check, Keyboard, Link2, Monitor, Sparkles } from 'lucide-react'
import { useSettings } from '../../context/SettingsContext'
import {
  COMPUTER_PRESETS,
  KEYBOARD_PRESETS,
  getComputerPreset,
  getKeyboardPreset
} from '../../lib/workstation'
import { cn } from '../../lib/utils'
import type { ComputerStyle, CrtBrightness, CrtPhosphor, KeyboardStyle } from '../../types'
import { ComputerThumb, KeyboardPreviewArt } from './workstationMedia'

type HardwareTab = 'computers' | 'keyboards'

const PHOSPHOR_SWATCHES: { id: CrtPhosphor; label: string; color: string }[] = [
  { id: 'emerald', label: 'Green', color: '#45d98a' },
  { id: 'amber', label: 'Amber', color: '#f5a536' },
  { id: 'ice', label: 'Ice', color: '#4ec6ff' }
]

const BRIGHTNESS_LEVELS: { id: CrtBrightness; label: string }[] = [
  { id: 'soft', label: 'Soft' },
  { id: 'normal', label: 'Normal' },
  { id: 'bright', label: 'Bright' }
]

export interface WorkstationMenuProps {
  /** Which horizontal edge the popover aligns to. */
  align?: 'left' | 'right'
  /** Optional controlled open state (e.g. clicking the monitor model badge). */
  externalOpen?: boolean
  onExternalOpenChange?: (open: boolean) => void
  /** Trigger styling variant: 'dock' matches Sidebar ProfileMenu; 'toolbar' matches TypingTest icon-btn. */
  triggerVariant?: 'dock' | 'toolbar'
  /** Optional callback after selecting a hardware preset (e.g. re-focus typing input). */
  onSelectComplete?: () => void
}

export default function WorkstationMenu({
  align = 'right',
  externalOpen,
  onExternalOpenChange,
  triggerVariant = 'dock',
  onSelectComplete
}: WorkstationMenuProps) {
  const { settings, update } = useSettings()
  const [internalOpen, setInternalOpen] = useState(false)
  const [tab, setTab] = useState<HardwareTab>('computers')
  const [matchKeyboard, setMatchKeyboard] = useState(true)
  const rootRef = useRef<HTMLDivElement>(null)

  const isControlled = typeof externalOpen === 'boolean'
  const open = isControlled ? externalOpen : internalOpen

  const setOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(open) : next
    if (!isControlled) setInternalOpen(resolved)
    onExternalOpenChange?.(resolved)
  }

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const activeComputer = getComputerPreset(settings.computerStyle)
  const activeKeyboard = getKeyboardPreset(settings.keyboardStyle)

  const selectComputer = (id: ComputerStyle) => {
    const preset = getComputerPreset(id)
    update(
      matchKeyboard
        ? { computerStyle: id, keyboardStyle: preset.defaultKeyboard }
        : { computerStyle: id }
    )
    onSelectComplete?.()
  }

  const selectKeyboard = (id: KeyboardStyle) => {
    update({ keyboardStyle: id })
    onSelectComplete?.()
  }

  const showPhosphorControls =
    settings.computerStyle === 'crt-84' ||
    settings.computerStyle === 'beige-95' ||
    settings.computerStyle === 'cyber-deck'

  return (
    <div ref={rootRef} className="relative flex items-center justify-center">
      {triggerVariant === 'dock' ? (
        <button
          type="button"
          data-tip={`Workstation: ${activeComputer.name} · ${activeKeyboard.name}`}
          data-tip-align={align}
          aria-label={`Change computer & keyboard (current: ${activeComputer.name})`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className="group relative flex h-8 shrink-0 items-center gap-1.5 rounded-xl px-1 transition-colors hover:bg-elevated/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:h-9 sm:px-1.5"
        >
          <span
            className={cn(
              'relative block h-7 w-9 overflow-hidden rounded-lg transition-all',
              open
                ? 'ring-2 ring-accent shadow-[0_0_14px_-3px_var(--c-accent)]'
                : 'ring-1 ring-line/85 group-hover:ring-accent/70'
            )}
          >
            <ComputerThumb styleId={activeComputer.id} eager />
            <span className="pointer-events-none absolute inset-0 rounded-lg ring-1 ring-inset ring-white/15" />
          </span>
          <span className="hidden max-w-[84px] truncate text-[10px] font-semibold uppercase tracking-[0.08em] text-sub transition-colors group-hover:text-text 2xl:inline">
            {activeComputer.name}
          </span>
        </button>
      ) : (
        <button
          type="button"
          data-tip={`Computer & Keyboard · ${activeComputer.name}`}
          data-tip-align={align}
          aria-label={`Change computer & keyboard (current: ${activeComputer.name})`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className={cn(
            'group relative flex h-[30px] items-center gap-1.5 rounded-lg border px-1.5 transition-all',
            open
              ? 'border-accent/60 bg-accent-soft text-accent'
              : 'border-line/70 bg-surface/80 text-sub hover:border-accent/50 hover:text-text'
          )}
        >
          <span className="relative block h-5 w-7 overflow-hidden rounded-[5px] ring-1 ring-white/15">
            <ComputerThumb styleId={activeComputer.id} eager />
          </span>
          <span className="hidden max-w-[78px] truncate text-[10px] font-semibold sm:inline">
            {activeComputer.name}
          </span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label="Choose computer and keyboard"
          className={cn(
            'pop-in absolute bottom-full z-50 mb-3 max-h-[min(78vh,540px)] w-[min(24.5rem,calc(100vw-1.25rem))] overflow-y-auto rounded-2xl border border-line/80 bg-surface/95 p-3.5 text-left shadow-[0_20px_54px_-14px_var(--c-shadow)] backdrop-blur-xl sm:p-4',
            align === 'left'
              ? 'left-0'
              : triggerVariant === 'dock'
                ? '-right-10 sm:right-0'
                : 'right-0'
          )}
        >
          {/* Active Equipped Hardware Header (ProfileMenu style) */}
          <div className="flex items-center gap-3">
            <span className="block h-12 w-16 shrink-0 overflow-hidden rounded-xl ring-2 ring-accent/45">
              <ComputerThumb styleId={activeComputer.id} eager />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[13px] font-semibold text-text">
                  {activeComputer.name}
                </span>
                <span className="shrink-0 rounded-md border border-accent/30 bg-accent-soft px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-accent">
                  {activeComputer.screenLabel}
                </span>
              </div>
              <div className="mt-0.5 truncate text-[10.5px] text-sub">{activeComputer.subtitle}</div>
              <div className="mt-1 flex items-center gap-1.5 text-[10px] text-faint">
                <Keyboard size={11} className="shrink-0 text-accent" />
                <span className="truncate font-medium text-sub">{activeKeyboard.name}</span>
                <span>·</span>
                <span className="truncate">{activeKeyboard.tag}</span>
              </div>
            </div>
          </div>

          {/* Segmented Switcher: Computers | Keyboards */}
          <div className="mt-3 flex items-center justify-between gap-2">
            <div
              className="grid flex-1 grid-cols-2 gap-1 rounded-xl border border-line/65 bg-elevated/45 p-1"
              role="tablist"
              aria-label="Hardware category"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'computers'}
                onClick={() => setTab('computers')}
                className={cn(
                  'flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold transition-all',
                  tab === 'computers'
                    ? 'bg-accent text-bg shadow-sm'
                    : 'text-sub hover:text-text'
                )}
              >
                <Monitor size={12} />
                Computers ({COMPUTER_PRESETS.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'keyboards'}
                onClick={() => setTab('keyboards')}
                className={cn(
                  'flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold transition-all',
                  tab === 'keyboards'
                    ? 'bg-accent text-bg shadow-sm'
                    : 'text-sub hover:text-text'
                )}
              >
                <Keyboard size={12} />
                Keyboards ({KEYBOARD_PRESETS.length})
              </button>
            </div>
          </div>

          {tab === 'computers' ? (
            <div className="mt-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-faint">
                  Pick a workstation (live preview)
                </span>
                <button
                  type="button"
                  onClick={() => setMatchKeyboard((v) => !v)}
                  title="Automatically equip each computer's matching keyboard"
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9.5px] font-semibold transition-colors',
                    matchKeyboard
                      ? 'border-accent/45 bg-accent-soft text-accent'
                      : 'border-line/70 bg-elevated/40 text-sub hover:text-text'
                  )}
                >
                  <Link2 size={10} />
                  {matchKeyboard ? 'Sync deck' : 'Keep deck'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {COMPUTER_PRESETS.map((preset) => {
                  const active = settings.computerStyle === preset.id
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => selectComputer(preset.id)}
                      title={`${preset.name} — ${preset.subtitle}`}
                      className={cn(
                        'group relative overflow-hidden rounded-xl border text-left transition-all duration-200',
                        active
                          ? 'border-accent ring-1 ring-accent shadow-[0_0_16px_-6px_var(--c-accent)]'
                          : 'border-line/70 hover:border-accent/60'
                      )}
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-bg">
                        <ComputerThumb
                          styleId={preset.id}
                          imgClassName="transition-transform duration-300 group-hover:scale-[1.06]"
                        />
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />
                        <div className="absolute inset-x-1.5 bottom-1.5 flex items-end justify-between gap-1">
                          <span className="truncate text-[10px] font-semibold leading-tight text-white drop-shadow-sm">
                            {preset.name}
                          </span>
                          {active && (
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent text-bg shadow-sm">
                              <Check size={9} strokeWidth={3} />
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : (
            <div className="mt-3">
              <div className="mb-2 flex items-center justify-between text-[9px] font-semibold uppercase tracking-[0.16em] text-faint">
                <span>Mix & match any keyboard</span>
                <span className="text-sub">{activeKeyboard.name}</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {KEYBOARD_PRESETS.map((kb) => {
                  const active = settings.keyboardStyle === kb.id
                  return (
                    <button
                      key={kb.id}
                      type="button"
                      onClick={() => selectKeyboard(kb.id)}
                      className={cn(
                        'group relative flex flex-col overflow-hidden rounded-xl border p-1.5 text-left transition-all duration-200',
                        active
                          ? 'border-accent bg-accent-soft/75 ring-1 ring-accent'
                          : 'border-line/65 bg-elevated/30 hover:border-accent/55 hover:bg-elevated/55'
                      )}
                    >
                      <div className="relative w-full">
                        <KeyboardPreviewArt styleId={kb.id} />
                        {active && (
                          <span className="absolute bottom-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-bg shadow-sm">
                            <Check size={9} strokeWidth={3} />
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 px-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-[11px] font-semibold text-text">
                            {kb.name}
                          </span>
                          <span className="shrink-0 text-[8.5px] font-semibold uppercase tracking-[0.08em] text-faint">
                            {kb.tag}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-[9.5px] text-sub">{kb.subtitle}</div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Quick Display Tuning Footer (persisted to settings.json) */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/50 pt-2.5">
            {showPhosphorControls ? (
              <div className="flex items-center gap-1.5">
                <Sparkles size={11} className="text-faint" />
                <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-faint">
                  Tube
                </span>
                <div className="flex items-center gap-1">
                  {PHOSPHOR_SWATCHES.map((p) => {
                    const active = settings.crtPhosphor === p.id
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          update({ crtPhosphor: p.id })
                          onSelectComplete?.()
                        }}
                        title={`Phosphor tint: ${p.label}`}
                        className={cn(
                          'flex h-5 w-5 items-center justify-center rounded-full border transition-transform hover:scale-105',
                          active ? 'border-text ring-1 ring-accent' : 'border-line/70 opacity-75'
                        )}
                        style={{ backgroundColor: p.color }}
                        aria-label={`Set phosphor to ${p.label}`}
                        aria-pressed={active}
                      />
                    )
                  })}
                </div>
              </div>
            ) : (
              <span className="text-[9.5px] text-faint">Saved automatically to settings.json</span>
            )}

            <div className="flex items-center gap-1 rounded-lg border border-line/60 bg-elevated/40 p-0.5">
              {BRIGHTNESS_LEVELS.map((b) => {
                const active = settings.crtBrightness === b.id
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      update({ crtBrightness: b.id })
                      onSelectComplete?.()
                    }}
                    className={cn(
                      'rounded-md px-2 py-0.5 text-[9.5px] font-semibold transition-colors',
                      active ? 'bg-accent text-bg' : 'text-sub hover:text-text'
                    )}
                  >
                    {b.label}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
