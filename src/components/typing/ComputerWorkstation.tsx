import { memo, useEffect, useState, type ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'
import type { TypingEngine } from '../../hooks/useTypingEngine'
import {
  TIME_LIMITS,
  WORD_LIMITS,
  type CrtBrightness,
  type CrtPhosphor,
  type Difficulty,
  type KeyboardLightingMode,
  type Mode,
  type QuoteLength
} from '../../types'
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
  /** Render the interactive terminal command prompt (time/words/quote/difficulty/modifiers) inside the CRT screen. */
  showPromptBar?: boolean
  lighting?: KeyboardLightingMode
  blindMode?: boolean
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
 * Coiled aviator cable routing from the left PC tower's bottom-front KB-LINK jack
 * cleanly down into the mechanical keyboard's upper-left rear port.
 */
const RETRO_CORD_PATH = 'M 72 2 C 72 16, 86 18, 120 18 C 154 18, 168 22, 168 35'

const CORD_COIL_CENTERS: Array<{ x: number; y: number; rot: number }> = [
  { x: 74, y: 10, rot: 78 },
  { x: 82, y: 15.5, rot: 36 },
  { x: 92, y: 17.5, rot: 12 },
  { x: 102, y: 18, rot: 0 },
  { x: 112, y: 18, rot: 0 },
  { x: 122, y: 18, rot: 0 },
  { x: 132, y: 18.2, rot: 6 },
  { x: 142, y: 19, rot: 14 },
  { x: 152, y: 21, rot: 28 },
  { x: 161, y: 25.5, rot: 56 }
]

/** Memoized static braided/coiled cable geometry so keystrokes only animate the pulse path. */
const CoiledCableBody = memo(function CoiledCableBody() {
  return (
    <>
      <path
        d={RETRO_CORD_PATH}
        fill="none"
        stroke="rgba(0, 0, 0, 0.28)"
        strokeWidth="10"
        strokeLinecap="round"
        transform="translate(0, 3)"
      />
      <path
        d={RETRO_CORD_PATH}
        fill="none"
        stroke="var(--pc-cord-dark)"
        strokeWidth="5.8"
        strokeLinecap="round"
      />
      {CORD_COIL_CENTERS.map((coil, idx) => (
        <rect
          key={idx}
          x={coil.x - 2.7}
          y={coil.y - 5.4}
          width="5.2"
          height="10.8"
          rx="2.6"
          fill="var(--pc-cord-light)"
          stroke="var(--pc-cord-dark)"
          strokeWidth="0.9"
          transform={`rotate(${coil.rot} ${coil.x} ${coil.y})`}
        />
      ))}
      <rect
        x="110"
        y="12.5"
        width="16"
        height="11"
        rx="2.5"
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
  blindMode = false
}: ComputerWorkstationProps) {
  const { settings, update } = useSettings()
  const [clock, setClock] = useState(() => formatClock(new Date()))
  const crtBrightness: CrtBrightness = settings.crtBrightness
  const crtPhosphor: CrtPhosphor = settings.crtPhosphor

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

  const phosphorHex = PHOSPHOR_COLORS[crtPhosphor]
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

  return (
    <div
      className="pc-workstation"
      data-crt-brightness={crtBrightness}
      data-crt-phosphor={crtPhosphor}
      data-lighting={lighting}
    >
      {/* ── Top Deck: Left Vertical PC Tower + Gap + Right Studio CRT Monitor ─ */}
      <div className="pc-top-deck">
        {/* Left: Standalone Vertical Desktop Computer Tower */}
        <aside className="pc-tower-unit" aria-label="Desktop computer tower">
          <div className="pc-tower-accent-strip" aria-hidden="true" />

          <div className="pc-tower-top">
            <div className="flex items-center gap-1.5">
              <span className="pc-cpu-badge" aria-hidden="true">
                <span className="pc-cpu-badge-dot" />
              </span>
              <span className="pc-chassis-label select-none">TZ-84</span>
            </div>
            <span
              className={cn('pc-led pc-floppy-led', engine.pressId > 0 && 'pc-led-tx')}
              data-on={isRunning || engine.pressId > 0}
              data-standby={!isRunning && engine.pressId === 0}
              data-tip="Drive activity"
              data-tip-pos="right"
              style={{ ['--pc-led-color' as string]: cableAccentColor }}
            />
          </div>

          {/* 5.25" Drive bay with boot diskette */}
          <div className="pc-floppy-bay">
            <div className="pc-floppy-header">
              <span className="pc-floppy-slot-guide" aria-hidden="true" />
              <span className="pc-floppy-latch" aria-hidden="true" />
            </div>
            <div className="pc-floppy-slot">
              <div className="pc-floppy-disk">
                <span className="pc-floppy-label select-none">TypeZ OS</span>
              </div>
            </div>
          </div>

          {/* Front precision cooling louver grille */}
          <div className="pc-tower-grille" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>

          {/* Hardware status LEDs */}
          <div className="pc-tower-leds">
            <span className="pc-tower-led-row" data-tip="Caps Lock indicator" data-tip-pos="right">
              <span
                className="pc-led"
                data-on={engine.capsLock}
                style={{ ['--pc-led-color' as string]: cableAccentColor }}
              />
              <span className={cn(engine.capsLock && 'pc-chassis-label-active')}>CAPS</span>
            </span>
            <span className="pc-tower-led-row" data-tip="Num Lock indicator" data-tip-pos="right">
              <span
                className="pc-led"
                data-on={engine.numLock}
                style={{ ['--pc-led-color' as string]: '#38bdf8' }}
              />
              <span className={cn(engine.numLock && 'pc-chassis-label-active')}>NUM</span>
            </span>
            <span className="pc-tower-led-row" data-tip="Typing streak flow" data-tip-pos="right">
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
              <span className={cn(engine.flowLevel >= 1 && 'pc-chassis-label-active')}>FLOW</span>
            </span>
          </div>

          {/* Bottom aviator keyboard link port */}
          <div className="pc-tower-port">
            <div className="pc-cpu-din-jack" data-tip="Keyboard aviator link" data-tip-pos="right">
              <span className="pc-cpu-din-plug" />
            </div>
            <span className="pc-chassis-label select-none">KB-LINK</span>
          </div>
        </aside>

        {/* Right: Studio CRT Computer Monitor */}
        <section className="pc-crt-monitor" aria-label="Studio CRT computer monitor">
          <div className="pc-crt-outer-shell">
            <div className="pc-crt-recess">
              {/* Curved dark phosphor CRT glass tube */}
              <div className="pc-crt-glass" onClick={onFocusScreen}>
                <div className="pc-crt-scanlines" aria-hidden="true" />
                <div className="pc-crt-vignette" aria-hidden="true" />
                <div className="pc-crt-reflection" aria-hidden="true" />

                {/* Compact CRT utility bar (status + native CRT Caps Lock badge + restart + clock) */}
                <div className="pc-crt-topbar">
                  <div className="flex items-center gap-2.5">
                    <span className="pc-crt-status-pill select-none">
                      <span className="pc-crt-status-dot" aria-hidden="true" />
                      CRT-84 // READY
                    </span>
                    <span
                      className="pc-crt-caps-pill select-none"
                      data-on={engine.capsLock ? 'true' : 'false'}
                      aria-live="polite"
                    >
                      <span className="pc-crt-caps-dot" aria-hidden="true" />
                      {engine.capsLock ? 'CAPS ON' : 'CAPS OFF'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation()
                        onRestart()
                        event.currentTarget.blur()
                      }}
                      data-tip="Restart test (Tab)"
                      data-tip-pos="bottom"
                      data-tip-align="right"
                      aria-label="Restart typing test"
                      className="pc-crt-restart-btn"
                    >
                      <RotateCcw size={11} />
                    </button>
                    <span className="tnum pc-crt-clock">{clock}</span>
                  </div>
                </div>

                {/* Iconic dot-matrix TYPEZ banner + interactive OS command prompt */}
                <header className="pc-crt-banner">
                  <DotMatrixWordmark />
                  {showPromptBar ? (
                    <nav
                      aria-label="Typing session command prompt"
                      className={cn('pc-crt-cmdbar', isRunning && 'pc-crt-cmdbar-dim')}
                      onClick={(event) => event.stopPropagation()}
                    >
                      <span className="pc-crt-cmd-prefix" aria-hidden="true">
                        C:\TYPEZ&gt;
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
                        {settings.mode === 'time'
                          ? TIME_LIMITS.map((limit) => (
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
                            ))
                          : settings.mode === 'words'
                            ? WORD_LIMITS.map((limit) => (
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
                                  {limit}
                                </button>
                              ))
                            : PROMPT_QUOTES.map((q) => (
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

            {/* Molded CRT monitor lower control bezel (brightness + phosphor tint + power) */}
            <div className="pc-crt-controls">
              <div className="flex items-center gap-2.5">
                <span className="pc-crt-model-tag select-none">TYPEZ · CRT-84</span>
                <span className="pc-crt-vent" aria-hidden="true" />
              </div>

              <div className="flex items-center gap-2.5">
                {/* Brightness rotary dial */}
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    cycleBrightness()
                    event.currentTarget.blur()
                  }}
                  data-tip={`Brightness: ${crtBrightness}`}
                  aria-label="Adjust CRT screen brightness"
                  className="pc-crt-dial"
                  data-level={crtBrightness}
                >
                  <span className="pc-crt-dial-notch" />
                </button>

                {/* Phosphor color tint dial — syncs both computer screen and keyboard buttons */}
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    cyclePhosphor()
                    event.currentTarget.blur()
                  }}
                  data-tip={`Screen & Keys: ${PHOSPHOR_LABELS[crtPhosphor]}`}
                  aria-label="Switch CRT & keyboard phosphor color"
                  className="pc-crt-dial pc-crt-dial-tint"
                  data-tint={crtPhosphor}
                >
                  <span className="pc-crt-dial-notch" />
                </button>

                <span className="pc-crt-divider" aria-hidden="true" />

                {/* Physical square power/reset switch + glowing phosphor LED */}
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
        </section>
      </div>

      {/* ── Coiled Aviator Keyboard Cable (Left Tower ↔ Keyboard) ───────── */}
      {showKeyboard && (
        <div className="pc-cord-bridge" aria-hidden="true">
          <svg
            viewBox="0 0 820 36"
            className="block h-full w-full overflow-visible"
            preserveAspectRatio="none"
          >
            <CoiledCableBody />

            {/* Live lighting-synced data pulse traveling through the cable */}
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

      {/* ── Precision Classic Popped-Up Mechanical Keyboard (exact 5px bezel) ── */}
      {showKeyboard && keyboardSlot && (
        <section
          className="pc-keyboard-chassis"
          data-lighting={lighting}
          aria-label="Connected mechanical keyboard"
        >
          {keyboardSlot}

          {/* Subtle front acrylic LED diffuser bar along the keyboard lip */}
          <div className="pc-kb-underglow-bar" aria-hidden="true" />
        </section>
      )}
    </div>
  )
}
