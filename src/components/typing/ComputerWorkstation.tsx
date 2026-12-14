import { useEffect, useState, type ReactNode } from 'react'
import { Monitor, RotateCcw } from 'lucide-react'
import type { TypingEngine } from '../../hooks/useTypingEngine'
import { useSettings } from '../../context/SettingsContext'
import { cn, formatTime } from '../../lib/utils'

interface ComputerWorkstationProps {
  engine: TypingEngine
  sessionTitle: string
  onRestart: () => void
  onFocusScreen: () => void
  screenContent: ReactNode
  keyboardSlot?: ReactNode
  showKeyboard?: boolean
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

/**
 * Path drawn from the keyboard's center USB-C port (x=430, y=74)
 * smoothly along the desk through the inline metallic coupler
 * and up into the monitor's rear USB-C input jack (x=256, y=0).
 */
const KEYBOARD_CABLE_PATH =
  'M 430 74 L 430 63 C 430 50, 396 50, 364 48 L 298 46 C 266 45, 256 30, 256 0'

export default function ComputerWorkstation({
  engine,
  sessionTitle,
  onRestart,
  onFocusScreen,
  screenContent,
  keyboardSlot,
  showKeyboard = true
}: ComputerWorkstationProps) {
  const { settings } = useSettings()
  const [clock, setClock] = useState(() => formatClock(new Date()))

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(formatClock(new Date()))
    }, 15000)
    return () => window.clearInterval(id)
  }, [])

  const isTime = engine.mode === 'time'
  const progressValue = isTime
    ? formatTime(engine.timeLeft)
    : `${engine.progress.done}/${engine.progress.total}`
  const ratio = isTime
    ? engine.elapsed / Math.max(1, engine.timeLimit)
    : engine.progress.done / Math.max(1, engine.progress.total)
  const pct = Math.min(100, Math.max(0, ratio * 100))
  const isRunning = engine.status === 'running'
  const comboLabel = engine.flowLevel >= 3 ? 'blazing' : engine.flowLevel >= 2 ? 'flow' : 'streak'

  return (
    <div className="pc-workstation">
      {/* ── Virtual Computer Monitor ─────────────────────────────────────── */}
      <section className="pc-monitor" aria-label="Virtual computer monitor">
        <div className="pc-monitor-bezel">
          {/* Recessed webcam pinhole */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-[3.5px] flex h-[5px] w-[5px] -translate-x-1/2 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/10"
          >
            <span className="h-[2px] w-[2px] rounded-full bg-sky-300/45" />
          </div>

          {/* LCD Display Glass */}
          <div className="pc-screen">
            <div className="pc-screen-glare" aria-hidden="true" />

            {/* Desktop OS Window Titlebar */}
            <div className="pc-screen-titlebar">
              <div className="flex min-w-0 items-center gap-2 text-[11px] text-sub">
                <Monitor size={12} className="shrink-0 text-accent/90" aria-hidden="true" />
                <span className="truncate font-medium text-text/90">{sessionTitle}</span>
              </div>

              <div className="flex shrink-0 items-center gap-3 text-[11px] text-sub">
                {engine.capsLock && (
                  <span className="font-mono text-[10px] font-semibold tracking-wider text-accent">
                    CAPS
                  </span>
                )}
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    onRestart()
                    event.currentTarget.blur()
                  }}
                  title="Restart typing test (Tab)"
                  aria-label="Restart typing test"
                  className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-sub transition-colors hover:bg-elevated hover:text-text"
                >
                  <RotateCcw size={11} />
                </button>
                <span className="tnum font-mono text-[10px] text-faint">{clock}</span>
              </div>
            </div>

            {/* Active Typing Screen Surface */}
            <div className="pc-screen-body cursor-text" onClick={onFocusScreen}>
              {screenContent}
            </div>

            {/* Integrated OS Editor Status Bar */}
            <div className="pc-screen-statusbar">
              {/* Hairline progress track along top edge of status bar */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-line/35"
              >
                <div
                  className="h-full bg-accent transition-[width] duration-150 ease-out"
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[11px]">
                <span className="flex items-baseline gap-1">
                  <span className="tnum font-mono text-[13px] font-semibold text-accent">
                    {settings.liveWpm ? engine.wpm : '—'}
                  </span>
                  <span className="text-[10px] text-faint">wpm</span>
                </span>
                <span className="text-line" aria-hidden="true">
                  ·
                </span>
                <span className="flex items-baseline gap-1">
                  <span className="tnum font-mono font-semibold text-text">
                    {engine.accuracy.toFixed(0)}%
                  </span>
                  <span className="text-[10px] text-faint">acc</span>
                </span>
                <span className="text-line" aria-hidden="true">
                  ·
                </span>
                <span className="flex items-baseline gap-1">
                  <span className="tnum font-mono font-semibold text-text">{progressValue}</span>
                  <span className="text-[10px] text-faint">{isTime ? 'left' : 'words'}</span>
                </span>
                <span className="hidden text-line sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden items-baseline gap-1 sm:flex">
                  <span
                    className={cn(
                      'tnum font-mono font-semibold',
                      engine.errors > 0 ? 'text-error' : 'text-text'
                    )}
                  >
                    {engine.errors}
                  </span>
                  <span className="text-[10px] text-faint">err</span>
                </span>
                {engine.streak >= 8 && (
                  <>
                    <span className="hidden text-line sm:inline" aria-hidden="true">
                      ·
                    </span>
                    <span className="hidden items-baseline gap-1 sm:flex">
                      <span className="tnum font-mono font-semibold text-accent">
                        {engine.streak}x
                      </span>
                      <span className="text-[10px] text-faint">{comboLabel}</span>
                    </span>
                  </>
                )}
              </div>

              <span className="hidden font-mono text-[10px] text-faint sm:inline">
                {isRunning ? 'Typing' : 'Ready — type on keyboard'}
              </span>
            </div>
          </div>
        </div>

        {/* Brushed Lower Monitor Chin */}
        <div className="pc-monitor-chin">
          <span className="text-[8.5px] font-semibold tracking-[0.28em] text-faint/80 select-none">
            TYPINGZONE
          </span>
          {/* Recessed hardware power LED (solid, no pulsing) */}
          <span
            aria-hidden="true"
            className={cn(
              'absolute right-4 h-[5px] w-[5px] rounded-full transition-colors duration-200',
              isRunning
                ? 'bg-accent shadow-[0_0_6px_var(--c-accent)]'
                : 'bg-faint/45'
            )}
          />
        </div>
      </section>

      {/* ── Monitor Aluminum Stand & Connected USB-C Cable ───────────────── */}
      <div className="pc-stand-bridge" aria-hidden="true">
        <svg
          viewBox="0 0 860 74"
          className="block h-full w-full overflow-visible"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <linearGradient id="pc-neck-grad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--pc-stand-dark)" />
              <stop offset="22%" stopColor="var(--pc-stand-light)" />
              <stop offset="52%" stopColor="var(--pc-stand-mid)" />
              <stop offset="82%" stopColor="var(--pc-stand-light)" />
              <stop offset="100%" stopColor="var(--pc-stand-dark)" />
            </linearGradient>
            <linearGradient id="pc-foot-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--pc-stand-light)" />
              <stop offset="100%" stopColor="var(--pc-stand-dark)" />
            </linearGradient>
            <linearGradient id="pc-coupler-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--pc-cable-hi)" />
              <stop offset="50%" stopColor="var(--pc-coupler)" />
              <stop offset="100%" stopColor="var(--pc-cable)" />
            </linearGradient>
          </defs>

          {/* Subtle desk surface horizon line */}
          <line
            x1="28"
            y1="56"
            x2="832"
            y2="56"
            stroke="var(--c-line)"
            strokeOpacity="0.45"
            strokeWidth="1"
          />

          {/* Grounded shadow beneath monitor foot */}
          <ellipse cx="430" cy="59" rx="112" ry="6" fill="var(--c-shadow)" opacity="0.55" />

          {/* Tapered machined monitor stand column */}
          <polygon
            points="398,0 462,0 472,49 388,49"
            fill="url(#pc-neck-grad)"
            stroke="var(--pc-shell-border)"
            strokeWidth="0.9"
          />
          {/* Under-chin shadow cast onto neck */}
          <rect x="398" y="0" width="64" height="6" fill="#000000" opacity="0.28" />

          {/* Sculpted low-profile aluminum monitor base plate */}
          <path
            d="M 332 51 Q 332 46 344 46 L 516 46 Q 528 46 528 51 L 534 57 Q 534 60 524 60 L 336 60 Q 326 60 326 57 Z"
            fill="url(#pc-foot-grad)"
            stroke="var(--pc-shell-border)"
            strokeWidth="1"
          />
          <line
            x1="342"
            y1="48"
            x2="518"
            y2="48"
            stroke="#ffffff"
            strokeOpacity="0.16"
            strokeWidth="1"
          />

          {/* Connected Keyboard USB-C Braided Cable (Computer ↔ Keyboard) */}
          {showKeyboard && (
            <g>
              {/* Monitor rear USB-C input jack strain-relief boot */}
              <rect
                x="249"
                y="0"
                width="14"
                height="9"
                rx="2"
                fill="var(--pc-coupler)"
                stroke="var(--pc-shell-border)"
                strokeWidth="0.8"
              />

              {/* Soft desk drop shadow under cable */}
              <path
                d={KEYBOARD_CABLE_PATH}
                fill="none"
                stroke="var(--c-shadow)"
                strokeWidth="7.5"
                strokeLinecap="round"
                opacity="0.45"
                transform="translate(0, 3)"
              />

              {/* Outer matte braided cable sheath */}
              <path
                d={KEYBOARD_CABLE_PATH}
                fill="none"
                stroke="var(--pc-cable)"
                strokeWidth="5.2"
                strokeLinecap="round"
              />

              {/* Subtle braided highlight fiber along top of cable */}
              <path
                d={KEYBOARD_CABLE_PATH}
                fill="none"
                stroke="var(--pc-cable-hi)"
                strokeWidth="1.5"
                strokeDasharray="3 4"
                strokeLinecap="round"
                opacity="0.72"
              />

              {/* Coiled tactile cord ribs along horizontal desk segment */}
              {[306, 313, 320, 327, 334, 341].map((cx) => (
                <rect
                  key={cx}
                  x={cx}
                  y="41.5"
                  width="4.2"
                  height="10.5"
                  rx="2.1"
                  fill="var(--pc-cable)"
                  stroke="var(--pc-cable-hi)"
                  strokeWidth="0.7"
                />
              ))}

              {/* Machined inline metallic USB-C aviator coupler */}
              <rect
                x="350"
                y="42.5"
                width="26"
                height="9.5"
                rx="3"
                fill="url(#pc-coupler-grad)"
                stroke="var(--pc-shell-border)"
                strokeWidth="0.8"
              />
              <line
                x1="363"
                y1="42.5"
                x2="363"
                y2="52"
                stroke="var(--pc-cable)"
                strokeWidth="1.2"
              />

              {/* Live keystroke signal pulse racing from keyboard up into monitor */}
              {engine.pressId > 0 && (
                <path
                  key={engine.pressId}
                  d={KEYBOARD_CABLE_PATH}
                  fill="none"
                  stroke={engine.lastCorrect ? 'var(--c-accent)' : 'var(--c-error)'}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  className="pc-cable-pulse"
                />
              )}
            </g>
          )}
        </svg>
      </div>

      {/* ── Connected Mechanical Desktop Keyboard ────────────────────────── */}
      {showKeyboard && keyboardSlot && (
        <section className="pc-keyboard-chassis" aria-label="Connected virtual keyboard">
          {/* Molded USB-C connector port joining cable to keyboard */}
          <div className="pc-kb-port" aria-hidden="true" />

          {/* Slim machined keyboard top bezel with real hardware LEDs */}
          <div className="pc-kb-header">
            <span className="font-mono text-[8.5px] font-medium tracking-[0.2em] text-faint/80 select-none">
              TZ-65
            </span>
            <div className="flex items-center gap-3 text-[8.5px] font-mono tracking-wider text-faint">
              <span className="flex items-center gap-1.5">
                <span
                  className={cn(
                    'h-[4.5px] w-[4.5px] rounded-full transition-colors duration-150',
                    engine.capsLock
                      ? 'bg-accent shadow-[0_0_6px_var(--c-accent)]'
                      : 'bg-faint/35'
                  )}
                />
                CAPS
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className={cn(
                    'h-[4.5px] w-[4.5px] rounded-full transition-colors duration-150',
                    isRunning
                      ? 'bg-accent shadow-[0_0_6px_var(--c-accent)]'
                      : 'bg-accent/45'
                  )}
                />
                USB
              </span>
            </div>
          </div>

          {keyboardSlot}
        </section>
      )}
    </div>
  )
}
