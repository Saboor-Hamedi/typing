import {
  History,
  Keyboard,
  LayoutDashboard,
  Palette,
  Settings as SettingsIcon,
  Trophy
} from 'lucide-react'
import { useSettings } from '../context/SettingsContext'
import { THEMES } from '../lib/themes'
import { cn } from '../lib/utils'
import type { View } from '../types'
import ProfileMenu from './profile/ProfileMenu'

interface SidebarProps {
  view: View
  onChange: (view: View) => void
}

const NAV: { id: View; label: string; icon: typeof Keyboard }[] = [
  { id: 'type', label: 'Type', icon: Keyboard },
  { id: 'levels', label: 'Levels', icon: Trophy },
  { id: 'dashboard', label: 'Stats', icon: LayoutDashboard },
  { id: 'history', label: 'History', icon: History },
  { id: 'settings', label: 'Settings', icon: SettingsIcon }
]

export default function Sidebar({ view, onChange }: SidebarProps) {
  const { settings, update } = useSettings()
  const activeTheme = THEMES.find((theme) => theme.id === settings.theme) ?? THEMES[0]

  const cycleTheme = () => {
    const index = THEMES.findIndex((theme) => theme.id === settings.theme)
    const next = THEMES[(index + 1) % THEMES.length]
    update({ theme: next.id })
  }

  return (
    <aside className="relative z-30 flex w-[72px] shrink-0 flex-col items-center border-r border-line/50 bg-bg/30 py-3 backdrop-blur">
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-accent/[0.08] via-accent/[0.02] to-transparent" />

      <div className="relative flex flex-1 flex-col items-center gap-1">
        {NAV.map((item) => {
          const active = view === item.id
          const Icon = item.icon
          return (
            <button
              key={item.id}
              onClick={() => onChange(item.id)}
              className={cn(
                'group relative flex h-[58px] w-[54px] flex-col items-center justify-center gap-1.5 rounded-lg transition-colors duration-150',
                active ? 'text-accent' : 'text-sub hover:text-text'
              )}
              aria-current={active ? 'page' : undefined}
            >
              <span
                className={cn(
                  'absolute inset-0 rounded-lg bg-gradient-to-t from-accent/15 via-accent/5 to-transparent transition-opacity duration-200',
                  active ? 'opacity-100' : 'opacity-0 group-hover:opacity-40'
                )}
              />
              {active && (
                <span className="absolute left-0 top-1/2 h-7 w-[2px] -translate-y-1/2 rounded-r bg-gradient-to-t from-accent/30 via-accent to-accent/30" />
              )}
              <Icon size={19} strokeWidth={active ? 2.1 : 1.8} className="relative" />
              <span className="relative text-[9px] font-medium uppercase tracking-[0.12em]">
                {item.label}
              </span>
            </button>
          )
        })}
      </div>

      <div className="relative flex flex-col items-center gap-2">
        <ProfileMenu onOpenLevels={() => onChange('levels')} />
        <button
          onClick={cycleTheme}
          title="Cycle theme"
          className="group relative flex h-11 w-11 items-center justify-center rounded-lg text-sub transition-colors hover:text-text"
        >
          <span className="absolute inset-0 rounded-lg bg-gradient-to-t from-accent/10 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
          <span
            className="relative flex h-6 w-6 items-center justify-center rounded-full ring-1 ring-white/10 transition-transform group-hover:scale-110"
            style={{ background: activeTheme.accent }}
          >
            <Palette size={12} className="text-black/70" />
          </span>
        </button>
        <span className="text-[9px] font-medium tracking-[0.18em] text-faint">v2</span>
      </div>
    </aside>
  )
}
