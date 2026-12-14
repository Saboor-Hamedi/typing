import {
  Gamepad2,
  GraduationCap,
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
  { id: 'lessons', label: 'Lessons', icon: GraduationCap },
  { id: 'games', label: 'Games', icon: Gamepad2 },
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
    <aside className="relative z-30 flex h-16 w-full shrink-0 flex-row items-center justify-between border-t border-line/60 bg-bg/70 px-2 backdrop-blur-lg sm:h-auto sm:w-[72px] sm:flex-col sm:border-r sm:border-t-0 sm:bg-bg/35 sm:px-0 sm:py-3">
      <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-40 bg-gradient-to-t from-accent/[0.08] via-accent/[0.02] to-transparent sm:block" />

      <nav
        aria-label="Primary navigation"
        className="relative flex flex-1 flex-row items-center justify-around gap-0.5 sm:flex-col sm:justify-start sm:gap-1"
      >
        {NAV.map((item) => {
          const active = view === item.id
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={cn(
                'group relative flex h-12 w-12 flex-col items-center justify-center gap-1 rounded-xl transition-colors duration-150 sm:h-[54px] sm:w-[54px] sm:gap-1',
                active ? 'text-accent' : 'text-sub hover:text-text'
              )}
              aria-current={active ? 'page' : undefined}
            >
              <span
                className={cn(
                  'absolute inset-0 rounded-xl bg-gradient-to-t from-accent/15 via-accent/5 to-transparent transition-opacity duration-200',
                  active ? 'opacity-100' : 'opacity-0 group-hover:opacity-45'
                )}
              />
              {active && (
                <>
                  <span className="absolute -top-[9px] inset-x-2.5 h-[2px] rounded-b bg-accent sm:hidden" />
                  <span className="absolute inset-y-2 -left-[9px] hidden w-[2.5px] rounded-r bg-gradient-to-t from-accent/30 via-accent to-accent/30 sm:block" />
                </>
              )}
              <Icon size={18} strokeWidth={active ? 2.15 : 1.8} className="relative" />
              <span className="relative text-[8px] font-semibold uppercase tracking-[0.12em] sm:text-[9px]">
                {item.label}
              </span>
            </button>
          )
        })}
      </nav>

      {/* Bottom utility stack: Theme switcher first, circular Profile avatar at the very bottom */}
      <div className="relative flex flex-row items-center gap-1.5 pl-1.5 sm:flex-col sm:gap-2.5 sm:border-t sm:border-line/45 sm:pl-0 sm:pt-3">
        <button
          type="button"
          onClick={cycleTheme}
          data-tip={`Theme: ${activeTheme.name}`}
          data-tip-pos="right"
          aria-label={`Cycle theme (current: ${activeTheme.name})`}
          className="group relative flex h-10 w-10 items-center justify-center rounded-xl text-sub transition-colors hover:text-text sm:h-10 sm:w-10"
        >
          <span className="absolute inset-0 rounded-xl bg-gradient-to-t from-accent/10 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
          <span
            className="relative flex h-6 w-6 items-center justify-center rounded-full ring-1 ring-white/15 transition-transform group-hover:scale-110"
            style={{ background: activeTheme.accent }}
          >
            <Palette size={12} className="text-black/75" />
          </span>
        </button>

        <ProfileMenu
          active={view === 'profile'}
          onOpenProfile={() => onChange('profile')}
          onOpenLevels={() => onChange('levels')}
        />
      </div>
    </aside>
  )
}
