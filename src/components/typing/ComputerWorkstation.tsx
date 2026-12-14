import { memo, useEffect, useState, type ReactNode } from 'react'
import { Monitor, RotateCcw } from 'lucide-react'
import type { TypingEngine } from '../../hooks/useTypingEngine'
import {
  TIME_LIMITS,
  WORD_LIMITS,
  type ComputerStyle,
  type CrtBrightness,
  type CrtPhosphor,
  type Difficulty,
  type KeyboardLightingMode,
  type KeyboardStyle,
  type Mode,
  type QuoteLength
} from '../../types'
import { useSettings } from '../../context/SettingsContext'
import { COMPUTER_PRESETS, getComputerPreset } from '../../lib/workstation'
import { cn, formatTime } from '../../lib/utils'

interface ComputerWorkstationProps {
  engine: TypingEngine
  sessionTitle: string
  onRestart: () => void
  onFocusScreen: () => void
  screenContent: ReactNode
  keyboardSlot?: ReactNode
  showKeyboard?: boolean
  /** Render the interactive terminal command prompt (time/words/quote/difficulty/modifiers) inside the screen. */
  showPromptBar?: boolean
  lighting?: KeyboardLightingMode
  blindMode?: boolean
  computerStyle?: ComputerStyle
  keyboardStyle?: KeyboardStyle
  onOpenHardwarePicker?: () => void
}

const PROMPT_MODES: { id: Mode; label: string }[] = [
  { id: 'time', label: 'time' },
  { id: 'words', label: 'words' },
  { id: 'quote', label: 'quote' }
]

const PROMPT_DIFFICULTIES: { id: Difficulty; label: string }[] = [
  { id: 'mixed', label: 'mix' },
  { id: 'beginner', label: 'easy' },
  { id: 'intermediate', label: 'med' },
  { id: 'advanced', label: 'hard' }
]

const PROMPT_QUOTES: { id: QuoteLength; label: string }[] = [
  { id: 'short', label: 'short' },
  { id: 'long', label: 'long' }
]

function formatClock(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

/**
 * 5x7 dot-matrix glyphs spelling "TYPEZ" for retro CRT screens.
 */
const DOT_GLYPHS: Record<string, readonly string[]> = {
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111']
}

const DOT_WORD = ['T', 'Y', 'P', 'E', 'Z'] as const

const DOT_MATRIX_POINTS: Array<{ x: number; y: number }> = (() => {
  const pts: Array<{ x: number; y: number }> = []
  const step = 4.6
  const letterGap = 7.5
  DOT_WORD.forEach((ch, li) => {
    const grid = DOT_GLYPHS[ch]
    const baseX = li * (5 * step + letterGap)
    grid.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx += 1) {
        if (row[rx] === '1') {
          pts.push({ x: baseX + rx * step + 2.4, y: ry * step + 2.4 })
        }
      }
    })
  })
  return pts
})()

const DOT_MATRIX_WIDTH = DOT_WORD.length * (5 * 4.6) + (DOT_WORD.length - 1) * 7.5 + 2
const DOT_MATRIX_HEIGHT = 7 * 4.6 + 2

/** Memoized static dot-matrix SVG so 80+ circles never re-render on keystrokes. */
const DotMatrixWordmark = memo(function DotMatrixWordmark() {
  return (
    <svg
      viewBox={`0 0 ${DOT_MATRIX_WIDTH} ${DOT_MATRIX_HEIGHT}`}
      className="pc-crt-wordmark"
      role="img"
      aria-label="TYPEZ"
    >
      {DOT_MATRIX_POINTS.map((pt, idx) => (
        <circle key={idx} cx={pt.x} cy={pt.y} r="1.75" />
      ))}
    </svg>
  )
})

/**
 * High-craft custom coiled USB/DIN aviator cable routes (viewBox 0 0 820 44).
 * Always visible & clearly separating the computer from the mechanical keyboard.
 */
const LEFT_UNIT_CORD_PATH = 'M 74 3 C 74 20, 92 22, 138 22 L 246 22 C 274 22, 286 27, 286 41'
const CENTER_CORD_PATH = 'M 332 3 C 332 19, 348 22, 378 22 L 456 22 C 478 22, 490 27, 490 41'

const LEFT_UNIT_COILS: Array<{ x: number; y: number; rot: number }> = [
  { x: 102, y: 21.2, rot: 14 },
  { x: 111, y: 21.8, rot: 5 },
  { x: 120, y: 22, rot: 0 },
  { x: 129, y: 22, rot: 0 },
  { x: 138, y: 22, rot: 0 },
  { x: 147, y: 22, rot: 0 },
  { x: 156, y: 22, rot: 0 },
  { x: 165, y: 22, rot: 0 },
  { x: 174, y: 22, rot: 0 },
  { x: 183, y: 22, rot: 0 },
  { x: 192, y: 22, rot: 0 },
  { x: 201, y: 22, rot: 0 },
  { x: 210, y: 22, rot: 0 },
  { x: 219, y: 22, rot: 0 }
]

const CENTER_COILS: Array<{ x: number; y: number; rot: number }> = [
  { x: 356, y: 21.4, rot: 12 },
  { x: 365, y: 21.9, rot: 4 },
  { x: 374, y: 22, rot: 0 },
  { x: 383, y: 22, rot: 0 },
  { x: 392, y: 22, rot: 0 },
  { x: 401, y: 22, rot: 0 },
  { x: 410, y: 22, rot: 0 },
  { x: 419, y: 22, rot: 0 },
  { x: 428, y: 22, rot: 0 },
  { x: 437, y: 22, rot: 0 },
  { x: 446, y: 22, rot: 0 },
  { x: 455, y: 22, rot: 0 }
]

const CoiledCableBody = memo(function CoiledCableBody({
  variant
}: {
  variant: 'left-unit' | 'center'
}) {
  const isLeft = variant === 'left-unit'
  const path = isLeft ? LEFT_UNIT_CORD_PATH : CENTER_CORD_PATH
  const coils = isLeft ? LEFT_UNIT_COILS : CENTER_COILS
  const topPlugX = isLeft ? 74 : 332
  const botPlugX = isLeft ? 286 : 490
  const couplerX = isLeft ? 228 : 458

  return (
    <>
      {/* Grounded drop shadow below the suspended coiled wire */}
      <path
        d={path}
        fill="none"
        stroke="rgba(0, 0, 0, 0.34)"
        strokeWidth="10"
        strokeLinecap="round"
        transform="translate(0, 3)"
      />

      {/* Inner braided outer cable jacket */}
      <path
        d={path}
        fill="none"
        stroke="var(--pc-cord-dark)"
        strokeWidth="6.2"
        strokeLinecap="round"
      />
      <path
        d={path}
        fill="none"
        stroke="var(--pc-cord-light)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeDasharray="3 5"
        opacity="0.55"
      />

      {/* Top computer-port plug housing & rubber strain relief */}
      <rect
        x={topPlugX - 6}
        y="0"
        width="12"
        height="7.5"
        rx="2"
        fill="var(--pc-aviator-metal)"
        stroke="var(--pc-cord-dark)"
        strokeWidth="1"
      />
      <rect
        x={topPlugX - 4}
        y="6.5"
        width="8"
        height="4"
        rx="1.5"
        fill="var(--pc-cord-dark)"
      />

      {/* 3D helical spring coil loops with specular highlights */}
      {coils.map((coil, idx) => (
        <g key={idx} transform={`rotate(${coil.rot} ${coil.x} ${coil.y})`}>
          <rect
            x={coil.x - 3.1}
            y={coil.y - 7.8}
            width="6.2"
            height="15.6"
            rx="3.1"
            fill="var(--pc-cord-light)"
            stroke="var(--pc-cord-dark)"
            strokeWidth="1.05"
          />
          <line
            x1={coil.x - 0.9}
            y1={coil.y - 5.2}
            x2={coil.x - 0.9}
            y2={coil.y + 4.8}
            stroke="rgba(255, 255, 255, 0.32)"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
        </g>
      ))}

      {/* Machined GX16 metallic aviator quick-disconnect coupler */}
      <g>
        <rect
          x={couplerX}
          y="15.2"
          width="24"
          height="13.6"
          rx="3"
          fill="var(--pc-aviator-metal)"
          stroke="var(--pc-cord-dark)"
          strokeWidth="1.15"
        />
        <line
          x1={couplerX + 7}
          y1="15.8"
          x2={couplerX + 7}
          y2="28.2"
          stroke="var(--pc-cord-dark)"
          strokeWidth="1.1"
          opacity="0.65"
        />
        <line
          x1={couplerX + 12}
          y1="15.8"
          x2={couplerX + 12}
          y2="28.2"
          stroke="var(--pc-cord-dark)"
          strokeWidth="1.6"
          opacity="0.8"
        />
        <line
          x1={couplerX + 17}
          y1="15.8"
          x2={couplerX + 17}
          y2="28.2"
          stroke="var(--pc-cord-dark)"
          strokeWidth="1.1"
          opacity="0.65"
        />
        <line
          x1={couplerX + 2.5}
          y1="18.2"
          x2={couplerX + 21.5}
          y2="18.2"
          stroke="rgba(255, 255, 255, 0.45)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </g>

      {/* Bottom keyboard-port metallic USB-C plug */}
      <rect
        x={botPlugX - 4.5}
        y="33.5"
        width="9"
        height="4.5"
        rx="1.5"
        fill="var(--pc-cord-dark)"
      />
      <rect
        x={botPlugX - 6.5}
        y="37"
        width="13"
        height="7"
        rx="2"
        fill="var(--pc-aviator-metal)"
        stroke="var(--pc-cord-dark)"
        strokeWidth="1"
      />
    </>
  )
})

const PHOSPHOR_COLORS: Record<CrtPhosphor, string> = {
  emerald: '#6df2a7',
  amber: '#fbbf24',
  ice: '#5eead4'
}

const PHOSPHOR_LABELS: Record<CrtPhosphor, string> = {
  emerald: 'Emerald',
  amber: 'Amber',
  ice: 'Ice'
}

const SUPERCOMPUTER_BLADES = ['BLADE-01', 'BLADE-02', 'BLADE-03', 'BLADE-04'] as const

export default function ComputerWorkstation({
  engine,
  sessionTitle,
  onRestart,
  onFocusScreen,
  screenContent,
  keyboardSlot,
  showKeyboard = true,
  showPromptBar = false,
  lighting = 'accent',
  blindMode = false,
  computerStyle: computerStyleProp,
  keyboardStyle: keyboardStyleProp,
  onOpenHardwarePicker
}: ComputerWorkstationProps) {
  const { settings, update } = useSettings()
  const [clock, setClock] = useState(() => formatClock(new Date()))
  const [compactWidth, setCompactWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 760 : false
  )

  const crtBrightness: CrtBrightness = settings.crtBrightness
  const crtPhosphor: CrtPhosphor = settings.crtPhosphor
  const computerStyle: ComputerStyle = computerStyleProp ?? settings.computerStyle
  const keyboardStyle: KeyboardStyle = keyboardStyleProp ?? settings.keyboardStyle
  const preset = getComputerPreset(computerStyle)

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(formatClock(new Date()))
    }, 15000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 760px)')
    const sync = () => setCompactWidth(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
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
  const comboLabel = engine.flowLevel >= 3 ? 'BLAZING' : engine.flowLevel >= 2 ? 'FLOW' : 'STREAK'

  const isRetroTower = computerStyle === 'crt-84'
  const isBeigeDesktop = computerStyle === 'beige-95'
  const isStudioPro = computerStyle === 'studio-pro'
  const isSupercomputer = computerStyle === 'cyber-deck'
  const isLaptop = computerStyle === 'minimal-book'
  const isEink = computerStyle === 'eink-folio'

  const hasLeftHardwareUnit = isRetroTower || isStudioPro || isSupercomputer
  const hasCrtEffects = isRetroTower || isBeigeDesktop || isSupercomputer
  const showDotMatrix = isRetroTower || isBeigeDesktop

  const phosphorHex = isEink ? '#c25532' : PHOSPHOR_COLORS[crtPhosphor]
  const cableAccentColor =
    lighting === 'rgb'
      ? '#38bdf8'
      : lighting === 'aurora'
        ? '#2dd4bf'
        : lighting === 'ember'
          ? '#f97316'
          : phosphorHex
  const pulseColor = blindMode || engine.lastCorrect ? cableAccentColor : '#ff6b6b'

  const cycleBrightness = () => {
    const next: CrtBrightness =
      crtBrightness === 'normal' ? 'bright' : crtBrightness === 'bright' ? 'soft' : 'normal'
    update({ crtBrightness: next })
    onFocusScreen()
  }

  const cyclePhosphor = () => {
    const next: CrtPhosphor =
      crtPhosphor === 'emerald' ? 'amber' : crtPhosphor === 'amber' ? 'ice' : 'emerald'
    update({ crtPhosphor: next })
    onFocusScreen()
  }

  const cycleComputer = () => {
    const idx = COMPUTER_PRESETS.findIndex((p) => p.id === computerStyle)
    const next = COMPUTER_PRESETS[(idx + 1) % COMPUTER_PRESETS.length]
    update({ computerStyle: next.id, keyboardStyle: next.defaultKeyboard })
    onFocusScreen()
  }

  const cordVariant: 'left-unit' | 'center' =
    hasLeftHardwareUnit && !compactWidth ? 'left-unit' : 'center'
  const activeCordPath = cordVariant === 'left-unit' ? LEFT_UNIT_CORD_PATH : CENTER_CORD_PATH

  // Dynamic compute load bars (1..8) for Supercomputer X rack
  const loadBars = isRunning ? Math.min(8, Math.max(2, Math.round(engine.wpm / 14))) : 2

  return (
    <div
      className="pc-workstation"
      data-computer={computerStyle}
      data-keyboard={keyboardStyle}
      data-lighting={lighting}
      data-running={isRunning}
      data-crt-brightness={crtBrightness}
      data-crt-phosphor={crtPhosphor}
    >
      {/* ── Top Hardware Deck (Constant flex-1 height across all 6 computers) ── */}
      <div className="pc-top-deck">
        {/* 1. TZ-84 Left Vertical Desktop PC Tower */}
        {isRetroTower && (
          <aside className="pc-tower-unit" aria-label="TZ-84 vertical PC tower">
            <div className="pc-tower-accent-strip" aria-hidden="true" />

            <div className="pc-tower-top">
              <div className="pc-cpu-badge">
                <span className="pc-cpu-badge-dot" />
              </div>
              <span className="pc-chassis-label">TZ-84</span>
            </div>

            <div className="pc-floppy-bay">
              <div className="pc-floppy-header">
                <span
                  className={cn('pc-led pc-floppy-led', engine.pressId > 0 && 'pc-led-tx')}
                  data-on={isRunning || engine.pressId > 0}
                  style={{ ['--pc-led-color' as string]: cableAccentColor }}
                />
                <span className="pc-floppy-latch" />
              </div>
              <div className="pc-floppy-slot">
                <div className="pc-floppy-disk">
                  <span className="pc-floppy-label">TYPEZ.DSK</span>
                </div>
              </div>
            </div>

            <div className="pc-tower-grille" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>

            <div className="pc-tower-leds">
              <span className="pc-tower-led-row">
                <span
                  className="pc-led"
                  data-on="true"
                  style={{ ['--pc-led-color' as string]: cableAccentColor }}
                />
                PWR
              </span>
              <span className="pc-tower-led-row">
                <span
                  className={cn('pc-led', engine.pressId > 0 && 'pc-led-tx')}
                  data-on={isRunning || engine.pressId > 0}
                  style={{ ['--pc-led-color' as string]: cableAccentColor }}
                />
                RUN
              </span>
              <span className={cn('pc-tower-led-row', engine.capsLock && 'pc-chassis-label-active')}>
                <span
                  className="pc-led"
                  data-on={engine.capsLock}
                  style={{ ['--pc-led-color' as string]: cableAccentColor }}
                />
                CAPS
              </span>
            </div>

            <div className="pc-tower-port">
              <span className="pc-cpu-din-jack">
                <span className="pc-cpu-din-plug" />
              </span>
              <span className="pc-chassis-label">KB-LINK</span>
            </div>
          </aside>
        )}

        {/* 3. Studio Pro 5K Left Machined Aluminum Studio Cube */}
        {isStudioPro && (
          <aside className="pc-studio-cube-col" aria-label="Studio Pro compact desktop cube">
            <div className="pc-studio-cube">
              <div className="pc-studio-cube-top">
                <span className="pc-studio-cube-brand">STUDIO</span>
                <span className="pc-studio-cube-led" />
              </div>
              <div className="pc-studio-cube-face">
                <div className="pc-studio-cube-ports">
                  <span className="pc-usbc-port" title="Thunderbolt 4" />
                  <span className="pc-usbc-port pc-usbc-port-active" title="Keyboard USB-C" />
                  <span className="pc-sd-slot" title="SDXC" />
                </div>
                <span className="pc-studio-cube-sub">M4 ULTRA · 128G</span>
              </div>
              <div className="pc-studio-cube-vents" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
              </div>
            </div>
          </aside>
        )}

        {/* 4. Supercomputer X Left Mainframe Blade Rack */}
        {isSupercomputer && (
          <aside className="pc-super-rack" aria-label="Cray-X Supercomputer Blade Rack">
            <div className="pc-super-rack-header">
              <span className="pc-super-rack-title">CRAY-X</span>
              <span className="pc-super-rack-badge">16.4 PF</span>
            </div>

            <div className="pc-super-blades">
              {SUPERCOMPUTER_BLADES.map((blade, idx) => {
                const activePulse = isRunning && (engine.pressId + idx) % 4 === 0
                return (
                  <div key={blade} className="pc-super-blade">
                    <span className="pc-super-handle" aria-hidden="true" />
                    <div className="pc-super-blade-mid">
                      <span className="pc-super-blade-label">{blade}</span>
                      <div className="pc-super-blade-dots" aria-hidden="true">
                        <span
                          className="pc-super-dot"
                          data-lit="true"
                          style={{ ['--dot-c' as string]: '#22c55e' }}
                        />
                        <span
                          className="pc-super-dot"
                          data-lit={isRunning || idx === 0}
                          style={{ ['--dot-c' as string]: '#38bdf8' }}
                        />
                        <span
                          className="pc-super-dot"
                          data-lit={activePulse || engine.flowLevel >= idx}
                          style={{ ['--dot-c' as string]: '#f59e0b' }}
                        />
                      </div>
                    </div>
                    <span className="pc-super-handle" aria-hidden="true" />
                  </div>
                )
              })}
            </div>

            {/* Live Compute Load Telemetry Meter */}
            <div className="pc-super-meter" aria-hidden="true">
              <div className="pc-super-meter-head">
                <span>CORE LOAD</span>
                <span>{isRunning ? `${Math.min(99, Math.max(12, engine.wpm))}%` : 'IDLE'}</span>
              </div>
              <div className="pc-super-bars">
                {Array.from({ length: 8 }).map((_, i) => (
                  <span key={i} className="pc-super-bar" data-on={i < loadBars} />
                ))}
              </div>
            </div>

            {/* Armored Front I/O Port */}
            <div className="pc-super-port">
              <span className="pc-super-jack">
                <span className="pc-super-jack-pin" />
              </span>
              <span className="pc-super-port-label">BUS-01 · LINK</span>
            </div>
          </aside>
        )}

        {/* ── Main Display Unit (Transforms Silhouette per Computer) ── */}
        <section className="pc-crt-monitor" aria-label={`${preset.name} display`}>
          <div className="pc-crt-outer-shell">
            {/* Supercomputer corner hex bolts & top industrial caution bar */}
            {isSupercomputer && (
              <>
                <span className="pc-deck-bolt pc-deck-bolt-tl" aria-hidden="true" />
                <span className="pc-deck-bolt pc-deck-bolt-tr" aria-hidden="true" />
                <span className="pc-deck-bolt pc-deck-bolt-bl" aria-hidden="true" />
                <span className="pc-deck-bolt pc-deck-bolt-br" aria-hidden="true" />
                <span className="pc-super-caution-strip" aria-hidden="true" />
              </>
            )}

            {/* AeroBook Laptop camera notch with green status LED */}
            {isLaptop && (
              <div className="pc-laptop-notch" aria-hidden="true">
                <span className="pc-laptop-cam-dot" />
                <span className="pc-laptop-cam-led" />
              </div>
            )}

            {/* Classic 95 diagonal corner vents */}
            {isBeigeDesktop && (
              <div className="pc-beige-top-vents" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
                <span />
              </div>
            )}

            {/* PaperSlate walnut architectural side rails */}
            {isEink && (
              <>
                <span className="pc-walnut-rail pc-walnut-rail-left" aria-hidden="true" />
                <span className="pc-walnut-rail pc-walnut-rail-right" aria-hidden="true" />
              </>
            )}

            <div className="pc-crt-recess">
              <div className="pc-crt-glass" onClick={onFocusScreen}>
                {hasCrtEffects && (
                  <>
                    <div className="pc-crt-scanlines" aria-hidden="true" />
                    <div className="pc-crt-vignette" aria-hidden="true" />
                    <div className="pc-crt-reflection" aria-hidden="true" />
                  </>
                )}

                {isSupercomputer && <div className="pc-deck-reticle" aria-hidden="true" />}

                {/* Screen top status bar */}
                <div className="pc-crt-topbar">
                  <span className="pc-crt-status-pill">
                    {(isStudioPro || isLaptop) && (
                      <span className="pc-os-dots" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                      </span>
                    )}
                    <span className="pc-crt-status-dot" />
                    {isRunning ? 'ACTIVE' : 'ONLINE'} · {preset.screenLabel}
                  </span>

                  <div className="flex items-center gap-2">
                    <span
                      className="pc-crt-caps-pill"
                      data-on={engine.capsLock ? 'true' : 'false'}
                      aria-live="polite"
                    >
                      <span className="pc-crt-caps-dot" aria-hidden="true" />
                      CAPS
                    </span>

                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation()
                        onRestart()
                        event.currentTarget.blur()
                      }}
                      data-tip="Restart session (Tab)"
                      data-tip-align="right"
                      aria-label="Restart typing session"
                      className="pc-crt-restart-btn"
                    >
                      <RotateCcw size={10} />
                    </button>

                    <span className="tnum pc-crt-clock">{clock}</span>
                  </div>
                </div>

                {/* Screen brand header + embedded terminal mode/difficulty prompt */}
                <header className="pc-crt-banner">
                  {showDotMatrix ? (
                    <DotMatrixWordmark />
                  ) : (
                    <div className="pc-modern-wordmark" aria-label="TYPEZ">
                      <span>TYPEZ</span>
                    </div>
                  )}

                  {showPromptBar ? (
                    <nav
                      aria-label="Test controls"
                      className={cn('pc-crt-cmdbar', isRunning && 'pc-crt-cmdbar-dim')}
                      onClick={(event) => event.stopPropagation()}
                    >
                      <span className="pc-crt-cmd-prefix" aria-hidden="true">
                        {preset.promptPrefix}
                      </span>

                      <div className="pc-crt-cmd-group">
                        {PROMPT_MODES.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            className="pc-crt-cmd-btn"
                            data-active={settings.mode === m.id}
                            onClick={(event) => {
                              update({ mode: m.id })
                              event.currentTarget.blur()
                              onFocusScreen()
                            }}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>

                      <span className="pc-crt-cmd-sep" aria-hidden="true" />

                      <div className="pc-crt-cmd-group">
                        {settings.mode === 'time' &&
                          TIME_LIMITS.map((limit) => (
                            <button
                              key={limit}
                              type="button"
                              className="pc-crt-cmd-btn tnum"
                              data-active={settings.timeLimit === limit}
                              onClick={(event) => {
                                update({ timeLimit: limit })
                                event.currentTarget.blur()
                                onFocusScreen()
                              }}
                            >
                              {limit}s
                            </button>
                          ))}
                        {settings.mode === 'words' &&
                          WORD_LIMITS.map((limit) => (
                            <button
                              key={limit}
                              type="button"
                              className="pc-crt-cmd-btn tnum"
                              data-active={settings.wordLimit === limit}
                              onClick={(event) => {
                                update({ wordLimit: limit })
                                event.currentTarget.blur()
                                onFocusScreen()
                              }}
                            >
                              {limit}w
                            </button>
                          ))}
                        {settings.mode === 'quote' &&
                          PROMPT_QUOTES.map((q) => (
                            <button
                              key={q.id}
                              type="button"
                              className="pc-crt-cmd-btn"
                              data-active={settings.quoteLength === q.id}
                              onClick={(event) => {
                                update({ quoteLength: q.id })
                                event.currentTarget.blur()
                                onFocusScreen()
                              }}
                            >
                              {q.label}
                            </button>
                          ))}
                      </div>

                      <span className="pc-crt-cmd-sep" aria-hidden="true" />

                      <div className="pc-crt-cmd-group">
                        {PROMPT_DIFFICULTIES.map((diff) => (
                          <button
                            key={diff.id}
                            type="button"
                            className="pc-crt-cmd-btn"
                            data-active={settings.difficulty === diff.id}
                            onClick={(event) => {
                              update({ difficulty: diff.id })
                              event.currentTarget.blur()
                              onFocusScreen()
                            }}
                          >
                            {diff.label}
                          </button>
                        ))}
                      </div>

                      {settings.mode !== 'quote' && (
                        <>
                          <span className="pc-crt-cmd-sep" aria-hidden="true" />
                          <div className="pc-crt-cmd-group">
                            <button
                              type="button"
                              className="pc-crt-cmd-btn"
                              data-active={settings.punctuation}
                              onClick={(event) => {
                                update({ punctuation: !settings.punctuation })
                                event.currentTarget.blur()
                                onFocusScreen()
                              }}
                            >
                              @#
                            </button>
                            <button
                              type="button"
                              className="pc-crt-cmd-btn"
                              data-active={settings.numbers}
                              onClick={(event) => {
                                update({ numbers: !settings.numbers })
                                event.currentTarget.blur()
                                onFocusScreen()
                              }}
                            >
                              123
                            </button>
                          </div>
                        </>
                      )}
                    </nav>
                  ) : (
                    <p className="pc-crt-subtitle">{sessionTitle}</p>
                  )}
                </header>

                {/* Active typing stream */}
                <div className="pc-screen-body cursor-text">{screenContent}</div>

                {/* Screen stats, progress rail & prompt */}
                <footer className="pc-crt-footer">
                  <div className="pc-crt-stats">
                    <span className="tnum">
                      <strong>{settings.liveWpm ? engine.wpm : '--'}</strong> WPM
                    </span>
                    <span className="tnum">
                      <strong>{engine.accuracy.toFixed(0)}%</strong> ACC
                    </span>
                    <span className="tnum">
                      <strong>{progressValue}</strong> {isTime ? 'LEFT' : 'WORDS'}
                    </span>
                    <span className={cn('tnum', engine.errors > 0 && !blindMode && 'pc-crt-err')}>
                      <strong>{engine.errors}</strong> ERRORS
                    </span>
                    {engine.streak >= 8 && (
                      <span className="hidden tnum sm:inline">
                        <strong>{engine.streak}x</strong> {comboLabel}
                      </span>
                    )}
                  </div>

                  <div className="pc-crt-progress-track" aria-hidden="true">
                    <div className="pc-crt-progress-fill" style={{ width: `${pct}%` }} />
                  </div>

                  <div className="pc-crt-prompt-row">
                    <span>{isRunning ? 'Typing...' : 'Ready - type on keyboard'}</span>
                    <span className="hidden sm:inline">
                      {engine.capsLock ? 'SHIFT/CAPS' : preset.screenLabel}
                    </span>
                  </div>
                </footer>
              </div>
            </div>

            {/* Lower Display Chin Controls */}
            <div className="pc-crt-controls">
              <div className="flex min-w-0 items-center gap-2">
                {isBeigeDesktop && (
                  <span className="pc-vintage-stripes" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                )}
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    if (onOpenHardwarePicker) onOpenHardwarePicker()
                    else cycleComputer()
                    event.currentTarget.blur()
                  }}
                  data-tip="Switch computer & keyboard model"
                  data-tip-align="left"
                  className="pc-crt-model-btn"
                >
                  <Monitor size={10} />
                  <span>{preset.modelTag}</span>
                </button>
                {(isRetroTower || isBeigeDesktop) && (
                  <span className="pc-crt-vent hidden sm:inline-block" aria-hidden="true" />
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {/* Brightness rotary dial */}
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    cycleBrightness()
                    event.currentTarget.blur()
                  }}
                  data-tip={`Brightness: ${crtBrightness}`}
                  aria-label="Adjust screen brightness"
                  className="pc-crt-dial"
                  data-level={crtBrightness}
                >
                  <span className="pc-crt-dial-notch" />
                </button>

                {/* Screen phosphor/accent tint dial (for luminous displays) */}
                {!isEink && (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation()
                      cyclePhosphor()
                      event.currentTarget.blur()
                    }}
                    data-tip={`Screen accent: ${PHOSPHOR_LABELS[crtPhosphor]}`}
                    aria-label="Switch display phosphor color"
                    className="pc-crt-dial pc-crt-dial-tint"
                    data-tint={crtPhosphor}
                  >
                    <span className="pc-crt-dial-notch" />
                  </button>
                )}

                <span className="pc-crt-divider" aria-hidden="true" />

                <div className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="pc-led pc-crt-power-led"
                    data-on="true"
                    style={{ ['--pc-led-color' as string]: cableAccentColor }}
                  />
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation()
                      onRestart()
                      event.currentTarget.blur()
                    }}
                    data-tip="Reset session (Tab)"
                    data-tip-align="right"
                    aria-label="Reset typing session"
                    className="pc-crt-power-btn"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 2. Classic 95 Horizontal 1995 Desktop System Box (with Turbo 66MHz & 3.5" Floppy + CD-ROM) */}
          {isBeigeDesktop && (
            <div className="pc-beige-plinth" aria-hidden="true">
              <div className="pc-beige-plinth-left">
                <span className="pc-beige-badge">PC-95</span>
                <span className="pc-beige-turbo">66</span>
                <div className="pc-beige-leds">
                  <span
                    className={cn('pc-led', engine.pressId > 0 && 'pc-led-tx')}
                    data-on={isRunning || engine.pressId > 0}
                    style={{ ['--pc-led-color' as string]: '#22c55e' }}
                  />
                  <span
                    className="pc-led"
                    data-on={engine.capsLock}
                    style={{ ['--pc-led-color' as string]: '#f59e0b' }}
                  />
                </div>
              </div>
              <div className="pc-beige-drives">
                <div className="pc-beige-floppy-35">
                  <span className="pc-beige-floppy-slit" />
                  <span className="pc-beige-eject" />
                </div>
                <div className="pc-beige-cdrom hidden sm:flex">
                  <span className="pc-beige-cd-tray" />
                  <span className="pc-beige-cd-btn" />
                </div>
              </div>
              <div className="pc-beige-vents">
                <span />
                <span />
                <span />
                <span />
                <span />
              </div>
            </div>
          )}

          {/* 3. Studio Pro 5K Sculpted Brushed-Aluminum Display Stand */}
          {isStudioPro && (
            <div className="pc-studio-stand" aria-hidden="true">
              <div className="pc-studio-neck" />
              <div className="pc-studio-foot" />
            </div>
          )}

          {/* 5. AeroBook Laptop Unibody Lower Deck Base (with hinge barrel, thumb scoop & USB-C port — NOT glued to keyboard!) */}
          {isLaptop && (
            <div className="pc-laptop-deck" aria-hidden="true">
              <div className="pc-laptop-hinge-barrel" />
              <div className="pc-laptop-base-body">
                <div className="pc-laptop-speaker-grille">
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                <div className="pc-laptop-thumb-scoop" />
                <div className="pc-laptop-base-right">
                  <span className="pc-laptop-port-tag">USB-C</span>
                  <div className="pc-laptop-speaker-grille">
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 6. PaperSlate Brushed-Brass Drafting Easel Base */}
          {isEink && (
            <div className="pc-eink-stand" aria-hidden="true">
              <span className="pc-eink-foot-left" />
              <span className="pc-eink-bar" />
              <span className="pc-eink-foot-right" />
            </div>
          )}
        </section>
      </div>

      {/* ── Prominent Coiled Aviator Wire (Always Visible on Every Computer!) ── */}
      {showKeyboard && (
        <div className="pc-cord-bridge" aria-hidden="true">
          <svg
            viewBox="0 0 820 44"
            className="block h-full w-full overflow-visible"
            preserveAspectRatio="none"
          >
            <CoiledCableBody variant={cordVariant} />

            {engine.pressId > 0 && (
              <path
                key={engine.pressId}
                d={activeCordPath}
                fill="none"
                stroke={pulseColor}
                strokeWidth="2.8"
                strokeLinecap="round"
                className="pc-cable-pulse"
              />
            )}
          </svg>
        </div>
      )}

      {/* ── Connected Mechanical Keyboard Chassis (Locked Geometry = Zero Hand Shift) ── */}
      {showKeyboard && keyboardSlot && (
        <section
          className="pc-keyboard-chassis"
          data-keyboard={keyboardStyle}
          data-lighting={lighting}
          aria-label="Connected keyboard"
        >
          {keyboardSlot}
          <div className="pc-kb-underglow-bar" aria-hidden="true" />
        </section>
      )}
    </div>
  )
}
