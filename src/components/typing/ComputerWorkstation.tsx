import { useEffect, useState, type ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'
import type { TypingEngine } from '../../hooks/useTypingEngine'
import type { KeyboardLightingMode } from '../../types'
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
  lighting?: KeyboardLightingMode
  blindMode?: boolean
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

/**
 * 5x7 dot-matrix glyphs spelling "TYPEZ" for the authentic CRT phosphor header.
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

/**
 * Coiled keyboard cord path running from the keyboard's upper-left rear cable exit
 * smoothly across the wooden desk and curving into the CPU unit's front-left DIN jack.
 */
const RETRO_CORD_PATH =
  'M 185 36 C 148 36, 128 28, 126 17 C 124 7, 152 3, 212 3 L 222 3'

const CORD_COIL_CENTERS: Array<{ x: number; y: number; rot: number }> = [
  { x: 178, y: 35.5, rot: 2 },
  { x: 169, y: 34.8, rot: 8 },
  { x: 160, y: 33.4, rot: 14 },
  { x: 151, y: 31.4, rot: 22 },
  { x: 142, y: 28.6, rot: 34 },
  { x: 134, y: 24.6, rot: 52 },
  { x: 128, y: 19.4, rot: 74 },
  { x: 127, y: 13.4, rot: 102 },
  { x: 132, y: 8.6, rot: 130 },
  { x: 141, y: 5.8, rot: 152 },
  { x: 151, y: 4.3, rot: 166 },
  { x: 161, y: 3.5, rot: 174 },
  { x: 171, y: 3.2, rot: 178 },
  { x: 181, y: 3.1, rot: 180 },
  { x: 191, y: 3.0, rot: 180 },
  { x: 201, y: 3.0, rot: 180 }
]

export default function ComputerWorkstation({
  engine,
  sessionTitle,
  onRestart,
  onFocusScreen,
  screenContent,
  keyboardSlot,
  showKeyboard = true,
  lighting = 'accent',
  blindMode = false
}: ComputerWorkstationProps) {
  const { settings } = useSettings()
  const [clock, setClock] = useState(() => formatClock(new Date()))
  const [crtBrightness, setCrtBrightness] = useState<'normal' | 'bright' | 'soft'>('normal')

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
  const comboLabel = engine.flowLevel >= 3 ? 'BLAZING' : engine.flowLevel >= 2 ? 'FLOW' : 'STREAK'

  const cableAccentColor =
    lighting === 'rgb'
      ? '#a855f7'
      : lighting === 'aurora'
        ? '#2dd4bf'
        : lighting === 'ember'
          ? '#f97316'
          : '#5ef29d'
  const pulseColor = blindMode || engine.lastCorrect ? cableAccentColor : '#ff6b6b'

  const cycleBrightness = () => {
    setCrtBrightness((prev) =>
      prev === 'normal' ? 'bright' : prev === 'bright' ? 'soft' : 'normal'
    )
    onFocusScreen()
  }

  return (
    <div className="pc-workstation" data-crt-brightness={crtBrightness}>
      {/* Warm wooden desk surface plane grounding the CPU unit and mechanical keyboard */}
      <div className="pc-desk-surface" aria-hidden="true" />

      {/* ── Retro CRT Computer Monitor ───────────────────────────────────── */}
      <section className="pc-crt-monitor" aria-label="Retro CRT computer monitor">
        <div className="pc-crt-outer-shell">
          <div className="pc-crt-recess">
            {/* Curved dark phosphor CRT glass tube */}
            <div className="pc-crt-glass" onClick={onFocusScreen}>
              <div className="pc-crt-scanlines" aria-hidden="true" />
              <div className="pc-crt-vignette" aria-hidden="true" />
              <div className="pc-crt-reflection" aria-hidden="true" />

              {/* Compact CRT utility bar (restart + caps + clock) */}
              <div className="pc-crt-topbar">
                <span className="font-mono text-[9.5px] tracking-[0.14em] text-[#5ef29d]/60 select-none">
                  {engine.capsLock ? 'CAPS ON' : 'CRT-84'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation()
                      onRestart()
                      event.currentTarget.blur()
                    }}
                    title="Restart typing test (Tab)"
                    aria-label="Restart typing test"
                    className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-[#78f7b0]/70 transition-colors hover:bg-[#5ef29d]/15 hover:text-[#b4ffd3]"
                  >
                    <RotateCcw size={11} />
                  </button>
                  <span className="tnum font-mono text-[9.5px] text-[#5ef29d]/60">{clock}</span>
                </div>
              </div>

              {/* Iconic dot-matrix TYPEZ banner + session subtitle */}
              <header className="pc-crt-banner">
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
                <p className="pc-crt-subtitle">{sessionTitle}</p>
              </header>

              {/* Active phosphor typing stream */}
              <div className="pc-screen-body cursor-text">{screenContent}</div>

              {/* Phosphor terminal stats, segmented progress rail & ready prompt */}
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

                {/* Retro segmented phosphor progress bar */}
                <div className="pc-crt-progress-track" aria-hidden="true">
                  <div className="pc-crt-progress-fill" style={{ width: `${pct}%` }} />
                </div>

                <div className="pc-crt-prompt-row">
                  <span>{isRunning ? 'Typing...' : 'Ready - type on keyboard'}</span>
                  <span className="hidden sm:inline">
                    {engine.capsLock ? 'SHIFT/CAPS' : 'ONLINE'}
                  </span>
                </div>
              </footer>
            </div>
          </div>

          {/* Molded CRT monitor lower control bezel (dials + power button + green LED) */}
          <div className="pc-crt-controls">
            <span className="pc-crt-model-tag select-none">TYPEZ · CRT-84</span>

            <div className="flex items-center gap-3">
              {/* Recessed grille / contrast vent */}
              <span className="pc-crt-vent" aria-hidden="true" />

              {/* Brightness rotary dial */}
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  cycleBrightness()
                  event.currentTarget.blur()
                }}
                title={`CRT brightness: ${crtBrightness} (click to adjust)`}
                aria-label="Adjust CRT screen brightness"
                className="pc-crt-dial"
                data-level={crtBrightness}
              >
                <span className="pc-crt-dial-notch" />
              </button>

              {/* Contrast rotary dial */}
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  cycleBrightness()
                  event.currentTarget.blur()
                }}
                title="CRT contrast dial"
                aria-label="Adjust CRT contrast"
                className="pc-crt-dial pc-crt-dial-contrast"
              >
                <span className="pc-crt-dial-notch" />
              </button>

              <span className="h-4 w-px bg-black/15" aria-hidden="true" />

              {/* Physical square power button + glowing green power LED */}
              <div className="flex flex-col items-center gap-[3px]">
                <span
                  aria-hidden="true"
                  className="pc-led pc-crt-power-led"
                  data-on="true"
                  style={{ ['--pc-led-color' as string]: '#5ef29d' }}
                />
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    onRestart()
                    event.currentTarget.blur()
                  }}
                  title="Power / Reset session (Tab)"
                  aria-label="Reset typing session"
                  className="pc-crt-power-btn"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Low swivel base riser connecting CRT monitor to horizontal CPU desktop case */}
        <div className="pc-crt-riser" aria-hidden="true" />
      </section>

      {/* ── Horizontal Desktop PC System Unit (CPU + 5.25" Floppy Drive) ─── */}
      <section className="pc-cpu-unit" aria-label="Desktop computer system unit">
        <div className="pc-cpu-faceplate">
          {/* Left side: case badge, vent seam & front-left DIN keyboard jack */}
          <div className="pc-cpu-left">
            <div className="pc-cpu-top-row">
              <span className="pc-cpu-badge" aria-hidden="true" />
              <div className="pc-cpu-vents" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
              </div>
            </div>

            <div className="pc-cpu-groove" aria-hidden="true" />

            <div className="pc-cpu-port-row">
              {/* Front-left recessed DIN keyboard connector plug */}
              <div className="pc-cpu-din-jack" title="Keyboard DIN-5 connected">
                <span className="pc-cpu-din-plug" />
              </div>
              <span className="font-mono text-[7.5px] font-semibold tracking-[0.16em] text-[#5e5648]/80 select-none">
                KB-IN
              </span>
            </div>
          </div>

          {/* Right side: 5.25" Floppy Disk Drive bay with "TypeZ - Boot Disk" */}
          <div className="pc-floppy-bay">
            <div className="pc-floppy-header">
              <span className="pc-floppy-slot-guide" aria-hidden="true" />
              <span
                key={engine.pressId}
                className={cn('pc-led pc-floppy-led', engine.pressId > 0 && 'pc-led-tx')}
                data-on={isRunning || engine.pressId > 0}
                data-standby={!isRunning && engine.pressId === 0}
                style={{ ['--pc-led-color' as string]: '#5ef29d' }}
                title="Floppy disk activity"
              />
              {/* Mechanical drive turn-latch */}
              <span className="pc-floppy-latch" aria-hidden="true" />
            </div>

            {/* Dark floppy drive mouth with inserted black diskette + white printed label */}
            <div className="pc-floppy-slot">
              <div className="pc-floppy-disk">
                <span className="pc-floppy-label select-none">TypeZ - Boot Disk</span>
              </div>
            </div>
          </div>
        </div>
        {/* Recessed rubber feet grounding the CPU case on the desk */}
        <div className="pc-cpu-feet" aria-hidden="true">
          <span />
          <span />
        </div>
      </section>

      {/* ── Coiled Spiral Beige Keyboard Cable (CPU DIN port ↔ Keyboard) ── */}
      {showKeyboard && (
        <div className="pc-cord-bridge" aria-hidden="true">
          <svg
            viewBox="0 0 820 38"
            className="block h-full w-full overflow-visible"
            preserveAspectRatio="xMidYMid meet"
          >
            {/* Soft contact shadow on the wooden desk */}
            <path
              d={RETRO_CORD_PATH}
              fill="none"
              stroke="rgba(0, 0, 0, 0.48)"
              strokeWidth="12"
              strokeLinecap="round"
              transform="translate(0, 4)"
            />

            {/* Inner core cord */}
            <path
              d={RETRO_CORD_PATH}
              fill="none"
              stroke="var(--pc-cord-dark)"
              strokeWidth="6.5"
              strokeLinecap="round"
            />

            {/* Realistic beige spiral coils wrapping along the desk */}
            {CORD_COIL_CENTERS.map((coil, idx) => (
              <rect
                key={idx}
                x={coil.x - 3}
                y={coil.y - 6.2}
                width="5.6"
                height="12.4"
                rx="2.8"
                fill="var(--pc-cord-light)"
                stroke="var(--pc-cord-dark)"
                strokeWidth="0.9"
                transform={`rotate(${coil.rot} ${coil.x} ${coil.y})`}
              />
            ))}

            {/* Molded DIN strain-relief boot entering CPU front-left jack */}
            <rect
              x="212"
              y="-3"
              width="14"
              height="12"
              rx="2.5"
              fill="var(--pc-cord-light)"
              stroke="var(--pc-cord-dark)"
              strokeWidth="1"
            />

            {/* Live data pulse traveling through the coiled cable into the CPU */}
            {engine.pressId > 0 && (
              <path
                key={engine.pressId}
                d={RETRO_CORD_PATH}
                fill="none"
                stroke={pulseColor}
                strokeWidth="2.6"
                strokeLinecap="round"
                className="pc-cable-pulse"
              />
            )}
          </svg>
        </div>
      )}

      {/* ── Classic Retro Mechanical Desktop Keyboard ────────────────────── */}
      {showKeyboard && keyboardSlot && (
        <section
          className="pc-keyboard-chassis"
          data-lighting={lighting}
          aria-label="Connected retro mechanical keyboard"
        >
          {/* Slim top molded keyboard bezel with real hardware LEDs */}
          <div className="pc-kb-header">
            <span className="font-mono text-[8.5px] font-semibold tracking-[0.2em] text-[#5e5648]/85 select-none">
              TZ-65 MECHANICAL
            </span>
            <div className="flex items-center gap-3 font-mono text-[8.5px] font-medium tracking-wider text-[#625a4c]">
              <span className="flex items-center gap-1.5" title="Caps Lock status">
                <span
                  className="pc-led"
                  data-on={engine.capsLock}
                  style={{ ['--pc-led-color' as string]: '#5ef29d' }}
                />
                <span className={cn(engine.capsLock && 'font-semibold text-[#1f1c16]')}>CAPS</span>
              </span>
              <span className="hidden items-center gap-1.5 sm:flex" title="Num Lock status">
                <span
                  className="pc-led"
                  data-on={engine.numLock}
                  style={{ ['--pc-led-color' as string]: '#38bdf8' }}
                />
                <span className={cn(engine.numLock && 'font-semibold text-[#1f1c16]')}>NUM</span>
              </span>
              <span
                className="hidden items-center gap-1.5 sm:flex"
                title="Typing streak flow indicator"
              >
                <span
                  className="pc-led"
                  data-on={engine.flowLevel >= 1}
                  style={{
                    ['--pc-led-color' as string]:
                      engine.flowLevel >= 3
                        ? '#fb7185'
                        : engine.flowLevel >= 2
                          ? '#2dd4bf'
                          : cableAccentColor
                  }}
                />
                <span className={cn(engine.flowLevel >= 1 && 'font-semibold text-[#1f1c16]')}>
                  FLOW
                </span>
              </span>
              <span className="flex items-center gap-1.5" title="Keyboard DIN/USB link connected">
                <span
                  key={engine.pressId}
                  className={cn('pc-led', engine.pressId > 0 && 'pc-led-tx')}
                  data-on={isRunning || engine.pressId > 0}
                  data-standby={!isRunning && engine.pressId === 0}
                  style={{ ['--pc-led-color' as string]: '#34d399' }}
                />
                <span className="font-semibold text-[#2b261e]">USB</span>
              </span>
            </div>
          </div>

          {keyboardSlot}

          {/* Subtle front acrylic LED diffuser bar along the keyboard lip */}
          <div className="pc-kb-underglow-bar" aria-hidden="true" />
        </section>
      )}
    </div>
  )
}
