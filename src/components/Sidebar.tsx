import {
  Command,
  Gamepad2,
  GraduationCap,
  History,
  Keyboard,
  LayoutDashboard,
  Maximize2,
  Palette,
  Settings as SettingsIcon,
  Trophy,
  Volume2,
  VolumeX
} from 'lucide-react'
import { useLevelProgress } from '../context/LevelProgressContext'
import { useSettings } from '../context/SettingsContext'
import { playClick } from '../lib/sound'
import { THEMES } from '../lib/themes'
import { cn } from '../lib/utils'
import type { View } from '../types'
import ProfileMenu from './profile/ProfileMenu'
import WorkstationMenu from './typing/WorkstationMenu'

interface SidebarProps {
  view: View
  onChange: (view: View) => void
  onToggleZen?: () => void
  onOpenShortcuts?: () => void
}

const NAV: { id: View; label: string; icon: typeof Keyboard }[] = [
  { id: 'type', label: 'Type', icon: Keyboard },
  { id: 'lessons', label: 'Lessons', icon: GraduationCap },
  { id: 'games', label: 'Games', icon: Gamepad2 },
  { id: 'levels', label: 'Levels', icon: Trophy },
  { id: 'dashboard', label: 'Stats', icon: LayoutDashboard },
  { id: 'history', label: 'History', icon: History },
  { id: 'settings', label: 'Settings', icon: SettingsIcon }
]

export default function Sidebar({ view, onChange, onToggleZen, onOpenShortcuts }: SidebarProps) {
  const { settings, update } = useSettings()
  const { currentLevel } = useLevelProgress()
  const activeTheme = THEMES.find((theme) => theme.id === settings.theme) ?? THEMES[0]

  const cycleTheme = () => {
    const index = THEMES.findIndex((theme) => theme.id === settings.theme)
    const next = THEMES[(index + 1) % THEMES.length]
    update({ theme: next.id })
  }

  const toggleSound = () => {
    const next = !settings.sound
    update({ sound: next })
    if (next) playClick('key', settings.soundVolume, settings.soundProfile)
  }

  return (
    <footer className="relative z-40 mx-2 my-1.5 shrink-0 select-none sm:mx-2.5 sm:my-2">
      <div className="dock-shell">
        {/* Bottom-Left Island: Profile avatar & current rank */}
        <div className="dock-profile island-bar flex h-11 items-center gap-2 rounded-2xl px-1.5 sm:h-12 xl:pr-3">
          <ProfileMenu
            active={view === 'profile'}
            onOpenProfile={() => onChange('profile')}
            onOpenLevels={() => onChange('levels')}
          />
          <button
            type="button"
            onClick={() => onChange('profile')}
            data-tip="Open profile & stats"
            data-tip-align="left"
            className="hidden flex-col items-start text-left transition-opacity hover:opacity-85 xl:flex"
          >
            <span className="text-[11px] font-semibold leading-tight text-text">
              Lv.{currentLevel.level}
            </span>
            <span className="max-w-[92px] truncate text-[9px] font-medium uppercase tracking-[0.12em] text-sub">
              {currentLevel.name}
            </span>
          </button>
        </div>

        {/* Bottom-Center Island: Primary navigation dock */}
        <nav
          aria-label="Primary navigation"
          className="dock-nav island-bar flex h-11 items-center justify-around gap-0.5 rounded-2xl px-1 sm:h-12 sm:justify-center sm:gap-1 sm:px-1.5"
        >
          {NAV.map((item) => {
            const active = view === item.id
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange(item.id)}
                data-tip={item.label}
                className={cn(
                  'group relative flex h-8 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 transition-colors duration-150 sm:h-9 sm:flex-none sm:px-2.5 lg:px-3',
                  active
                    ? 'island-nav-active text-accent'
                    : 'text-sub hover:bg-elevated/65 hover:text-text'
                )}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={16} strokeWidth={active ? 2.2 : 1.85} className="relative shrink-0" />
                <span className="relative hidden text-[11px] font-semibold tracking-[0.02em] lg:inline">
                  {item.label}
                </span>
                {active && (
                  <span className="absolute -bottom-[5px] left-1/2 h-[2px] w-5 -translate-x-1/2 rounded-full bg-accent shadow-[0_0_10px_var(--c-accent)]" />
                )}
              </button>
            )
          })}
        </nav>

        {/* Bottom-Right Island: Quick utilities (Sound, Zen, Shortcuts, Theme — always visible) */}
        <div className="dock-utils island-bar flex h-11 items-center gap-0.5 rounded-2xl px-1.5 sm:h-12 sm:gap-1">
          <button
            type="button"
            onClick={toggleSound}
            data-tip={settings.sound ? 'Mute sound (Ctrl+M)' : 'Unmute sound (Ctrl+M)'}
            aria-label={settings.sound ? 'Mute sound' : 'Unmute sound'}
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors sm:h-9 sm:w-9',
              settings.sound
                ? 'text-sub hover:bg-elevated/70 hover:text-text'
                : 'text-faint hover:bg-elevated/70 hover:text-sub'
            )}
          >
            {settings.sound ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>

          {onToggleZen && (
            <button
              type="button"
              onClick={onToggleZen}
              data-tip="Zen mode (Ctrl+.)"
              aria-label="Toggle Zen mode"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sub transition-colors hover:bg-elevated/70 hover:text-text sm:h-9 sm:w-9"
            >
              <Maximize2 size={14} />
            </button>
          )}

          {onOpenShortcuts && (
            <button
              type="button"
              onClick={onOpenShortcuts}
              data-tip="Shortcuts (Ctrl+?)"
              aria-label="Keyboard shortcuts"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sub transition-colors hover:bg-elevated/70 hover:text-text sm:h-9 sm:w-9"
            >
              <Command size={14} />
            </button>
          )}

          <div className="mx-0.5 h-5 w-px shrink-0 bg-line/70" />

          <WorkstationMenu align="right" triggerVariant="dock" />

          <button
            type="button"
            onClick={cycleTheme}
            data-tip={`Theme: ${activeTheme.name}`}
            data-tip-align="right"
            aria-label={`Cycle theme (current: ${activeTheme.name})`}
            className="group relative flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-1.5 text-sub transition-colors hover:bg-elevated/70 hover:text-text sm:h-9 sm:px-2"
          >
            <span
              className="relative flex h-5 w-5 shrink-0 items-center justify-center rounded-full ring-1 ring-white/20 transition-transform group-hover:scale-105"
              style={{ background: activeTheme.accent }}
            >
              <Palette size={11} className="text-black/75" />
            </span>
            <span className="hidden text-[10px] font-semibold uppercase tracking-[0.08em] 2xl:inline">
              {activeTheme.name}
            </span>
          </button>
        </div>
      </div>
    </footer>
  )
}
