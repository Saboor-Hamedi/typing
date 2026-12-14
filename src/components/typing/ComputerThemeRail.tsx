/**
 * Right-side floating Hardware Studio Dock with smooth sliding Desk / Keys tabs.
 * Switch between all 6 Computers or mix-and-match any of the 6 Keyboards
 * directly from the typing stage with zero layout shift.
 */

import { useState } from 'react'
import { Check, Keyboard, Monitor } from 'lucide-react'
import { useSettings } from '../../context/SettingsContext'
import {
  COMPUTER_PRESETS,
  KEYBOARD_PRESETS,
  getComputerPreset,
  getKeyboardPreset
} from '../../lib/workstation'
import { cn } from '../../lib/utils'
import type { ComputerStyle, KeyboardStyle } from '../../types'
import { ComputerThumb, KeyboardPreviewArt } from './workstationMedia'

interface ComputerThemeRailProps {
  onSelectComplete?: () => void
}

type DockTab = 'computer' | 'keyboard'

const CARD_COMPUTER_NAMES: Record<ComputerStyle, string> = {
  'crt-84': 'TZ-84 Tower',
  'beige-95': 'Classic 95',
  'studio-pro': 'Studio 5K',
  'cyber-deck': 'Cray-X',
  'minimal-book': 'AeroBook',
  'eink-folio': 'PaperSlate'
}

const CARD_KEYBOARD_NAMES: Record<KeyboardStyle, string> = {
  'phosphor-mech': 'Phosphor 65',
  'retro-ibm': 'Model M',
  'alu-low': 'Chiclet',
  'tokyo-pbt': 'Sakura PBT',
  'terminal-brass': 'Obsidian',
  'transparent-ice': 'Crystal'
}

export default function ComputerThemeRail({ onSelectComplete }: ComputerThemeRailProps) {
  const { settings, update } = useSettings()
  const [tab, setTab] = useState<DockTab>('computer')

  const activeComputer = getComputerPreset(settings.computerStyle)
  const activeKeyboard = getKeyboardPreset(settings.keyboardStyle)

  const handleSelectComputer = (id: ComputerStyle) => {
    const preset = getComputerPreset(id)
    update({ computerStyle: id, keyboardStyle: preset.defaultKeyboard })
    onSelectComplete?.()
  }

  const handleSelectKeyboard = (id: KeyboardStyle) => {
    update({ keyboardStyle: id })
    onSelectComplete?.()
  }

  return (
    <aside
      aria-label="Computer and keyboard studio dock"
      className="island-bar absolute right-3 top-1/2 z-20 hidden w-[144px] -translate-y-1/2 select-none flex-col gap-2 rounded-2xl p-2 md:flex lg:right-4 lg:w-[158px]"
    >
      {/* Studio dock header */}
      <div className="flex items-center justify-between px-1">
        <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-faint">
          Studio Gear
        </span>
        <span
          className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_8px_var(--c-accent)]"
          aria-hidden="true"
        />
      </div>

      {/* Spacious segmented tab bar with sliding pill indicator */}
      <div
        role="tablist"
        aria-label="Hardware category"
        className="relative grid grid-cols-2 rounded-xl border border-line/70 bg-bg/75 p-1"
      >
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-[9px] bg-accent shadow-[0_3px_12px_-3px_var(--c-accent)] transition-transform duration-200 ease-out',
            tab === 'keyboard' && 'translate-x-full'
          )}
        />
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'computer'}
          onClick={() => setTab('computer')}
          className={cn(
            'relative z-10 flex h-8 items-center justify-center gap-1.5 rounded-[9px] text-[11px] font-semibold tracking-[0.01em] transition-colors duration-150',
            tab === 'computer' ? 'text-bg' : 'text-sub hover:text-text'
          )}
        >
          <Monitor size={13} strokeWidth={2.2} />
          <span>Desk</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'keyboard'}
          onClick={() => setTab('keyboard')}
          className={cn(
            'relative z-10 flex h-8 items-center justify-center gap-1.5 rounded-[9px] text-[11px] font-semibold tracking-[0.01em] transition-colors duration-150',
            tab === 'keyboard' ? 'text-bg' : 'text-sub hover:text-text'
          )}
        >
          <Keyboard size={13} strokeWidth={2.2} />
          <span>Keys</span>
        </button>
      </div>

      {/* 6 studio hardware cards (locked height across both tabs -> 0px shift) */}
      <div className="flex flex-col gap-1.5">
        {tab === 'computer'
          ? COMPUTER_PRESETS.map((preset) => {
              const active = settings.computerStyle === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectComputer(preset.id)}
                  data-tip={`${preset.name} · ${preset.subtitle}`}
                  data-tip-pos="left"
                  aria-label={`Switch computer to ${preset.name}`}
                  aria-pressed={active}
                  className={cn(
                    'group relative flex h-[50px] w-full shrink-0 rounded-xl border transition-[border-color,box-shadow,opacity] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent lg:h-[54px]',
                    active
                      ? 'border-accent ring-1 ring-accent/90 shadow-[0_0_16px_-4px_var(--c-accent)]'
                      : 'border-line/70 opacity-85 hover:border-accent/60 hover:opacity-100'
                  )}
                >
                  <div className="relative h-full w-full overflow-hidden rounded-[11px] bg-bg">
                    <ComputerThumb
                      styleId={preset.id}
                      eager
                      imgClassName="transition-transform duration-300 ease-out group-hover:scale-[1.05]"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/88 via-black/55 to-transparent px-2 pb-1 pt-3">
                      <span className="truncate text-[10px] font-semibold tracking-[0.01em] text-white/95">
                        {CARD_COMPUTER_NAMES[preset.id]}
                      </span>
                      <span className="flex shrink-0 items-center gap-0.5" aria-hidden="true">
                        {preset.swatches.slice(0, 2).map((color, idx) => (
                          <span
                            key={idx}
                            className="h-1.5 w-1.5 rounded-full ring-1 ring-white/25"
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </span>
                    </div>
                    {active && (
                      <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-bg shadow-[0_2px_8px_rgba(0,0,0,0.45)]">
                        <Check size={9} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                </button>
              )
            })
          : KEYBOARD_PRESETS.map((preset) => {
              const active = settings.keyboardStyle === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectKeyboard(preset.id)}
                  data-tip={`${preset.name} · ${preset.subtitle}`}
                  data-tip-pos="left"
                  aria-label={`Switch keyboard to ${preset.name}`}
                  aria-pressed={active}
                  className={cn(
                    'group relative flex h-[50px] w-full shrink-0 rounded-xl border transition-[border-color,box-shadow,opacity] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent lg:h-[54px]',
                    active
                      ? 'border-accent ring-1 ring-accent/90 shadow-[0_0_16px_-4px_var(--c-accent)]'
                      : 'border-line/70 opacity-85 hover:border-accent/60 hover:opacity-100'
                  )}
                >
                  <div className="relative h-full w-full overflow-hidden rounded-[11px] bg-bg">
                    <KeyboardPreviewArt
                      styleId={preset.id}
                      className="h-full w-full !aspect-auto rounded-none p-1.5 pb-4 transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-2 pb-1 pt-2.5">
                      <span className="truncate text-[10px] font-semibold tracking-[0.01em] text-white/95">
                        {CARD_KEYBOARD_NAMES[preset.id]}
                      </span>
                      <span className="flex shrink-0 items-center gap-0.5" aria-hidden="true">
                        {preset.swatches.slice(0, 2).map((color, idx) => (
                          <span
                            key={idx}
                            className="h-1.5 w-1.5 rounded-full ring-1 ring-white/25"
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </span>
                    </div>
                    {active && (
                      <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-bg shadow-[0_2px_8px_rgba(0,0,0,0.45)]">
                        <Check size={9} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
      </div>

      {/* Active rig micro-summary */}
      <div className="flex items-center justify-between gap-1 border-t border-line/55 px-1 pt-1.5 text-[9.5px] text-sub">
        <span className="truncate font-medium text-text/90">
          {tab === 'computer'
            ? CARD_KEYBOARD_NAMES[activeKeyboard.id]
            : CARD_COMPUTER_NAMES[activeComputer.id]}
        </span>
        <span className="shrink-0 font-mono text-[8.5px] uppercase tracking-[0.08em] text-faint">
          {tab === 'computer' ? 'KB' : 'PC'}
        </span>
      </div>
    </aside>
  )
}
