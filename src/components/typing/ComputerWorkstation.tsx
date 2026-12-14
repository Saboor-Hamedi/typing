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

/** Coiled aviator cable from left tower KB-LINK jack to keyboard. */
const TOWER_CORD_PATH = 'M 72 2 C 72 16, 86 18, 120 18 C 154 18, 168 22, 168 35'
/** Centered cable from monitor/plinth down to keyboard. */
const CENTER_CORD_PATH = 'M 410 2 C 410 15, 385 18, 355 18 C 325 18, 305 22, 305 35'
/** Clean straight minimal USB-C cable for Studio Pro & PaperSlate. */
const STRAIGHT_CORD_PATH = 'M 410 0 L 410 36'

const TOWER_COILS: Array<{ x: number; y: number; rot: number }> = [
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

const CENTER_COILS: Array<{ x: number; y: number; rot: number }> = [
  { x: 407, y: 10, rot: -74 },
  { x: 398, y: 15.5, rot: -32 },
  { x: 386, y: 17.5, rot: -10 },
  { x: 374, y: 18, rot: 0 },
  { x: 362, y: 18, rot: 0 },
  { x: 350, y: 18, rot: 0 },
  { x: 338, y: 18.5, rot: -8 },
  { x: 326, y: 19.5, rot: -18 },
  { x: 315, y: 22.5, rot: -40 }
]

const CoiledCableBody = memo(function CoiledCableBody({
  variant
}: {
  variant: 'tower' | 'center' | 'straight'
}) {
  if (variant === 'straight') {
    return (
      <>
        <path
          d={STRAIGHT_CORD_PATH}
          fill="none"
          stroke="rgba(0, 0, 0, 0.25)"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path
          d={STRAIGHT_CORD_PATH}
          fill="none"
          stroke="var(--pc-cord-dark)"
          strokeWidth="4.4"
          strokeLinecap="round"
        />
        <rect
          x="404"
          y="12"
          width="12"
          height="11"
          rx="3"
          fill="var(--pc-aviator-metal)"
          stroke="var(--pc-cord-dark)"
          strokeWidth="1"
        />
      </>
    )
  }

  const path = variant === 'tower' ? TOWER_CORD_PATH : CENTER_CORD_PATH
  const coils = variant === 'tower' ? TOWER_COILS : CENTER_COILS
  const couplerX = variant === 'tower' ? 110 : 352

  return (
    <>
      <path
        d={path}
        fill="none"
        stroke="rgba(0, 0, 0, 0.28)"
        strokeWidth="10"
        strokeLinecap="round"
        transform="translate(0, 3)"
      />
      <path
        d={path}
        fill="none"
        stroke="var(--pc-cord-dark)"
        strokeWidth="5.8"
        strokeLinecap="round"
      />
      {coils.map((coil, idx) => (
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
        x={couplerX}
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
  const isCyberDeck = computerStyle === 'cyber-deck'
  const isLaptop = computerStyle === 'minimal-book'
  const isEink = computerStyle === 'eink-folio'
  const hasCrtEffects = isRetroTower || isBeigeDesktop || isCyberDeck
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
    const idx = COMPUTER_PRESETS.findIndex((item) => item.id === computerStyle)
    const next = COMPUTER_PRESETS[(idx + 1) % COMPUTER_PRESETS.length]
    update({ computerStyle: next.id, keyboardStyle: next.defaultKeyboard })
    onFocusScreen()
  }

  const cordVariant: 'tower' | 'center' | 'straight' =
    isRetroTower && !compactWidth
      ? 'tower'
      : isStudioPro || isEink
        ? 'straight'
        : 'center'

  const activeCordPath =
    cordVariant === 'tower'
      ? TOWER_CORD_PATH
      : cordVariant === 'straight'
        ? STRAIGHT_CORD_PATH
        : CENTER_CORD_PATH

  return (
    <div
      className="pc-workstation"
      data-computer={computerStyle}
      data-keyboard={keyboardStyle}
      data-crt-brightness={crtBrightness}
      data-crt-phosphor={crtPhosphor}
      data-lighting={lighting}
    >
      {/* ── Top Deck: Computer Body + Monitor ───────────────────────────── */}
      <div className="pc-top-deck">
        {/* TZ-84 Left Vertical Tower */}
        {isRetroTower && (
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

            <div className="pc-tower-grille" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>

            <div className="pc-tower-leds">
              <span
                className="pc-tower-led-row"
                data-tip="Caps Lock indicator"
                data-tip-pos="right"
              >
                <span
                  className="pc-led"
                  data-on={engine.capsLock}
                  style={{ ['--pc-led-color' as string]: cableAccentColor }}
                />
                <span className={cn(engine.capsLock && 'pc-chassis-label-active')}>CAPS</span>
              </span>
              <span
                className="pc-tower-led-row"
                data-tip="Num Lock indicator"
                data-tip-pos="right"
              >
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

            <div className="pc-tower-port">
              <div
                className="pc-cpu-din-jack"
                data-tip="Keyboard aviator link"
                data-tip-pos="right"
              >
                <span className="pc-cpu-din-plug" />
              </div>
              <span className="pc-chassis-label select-none">KB-LINK</span>
            </div>
          </aside>
        )}

        {/* Primary Monitor / Display Unit */}
        <section className="pc-crt-monitor" aria-label={`${preset.name} monitor`}>
          <div className="pc-crt-outer-shell">
            {/* CyberDeck Mk.IV armored corner hex bolts & side radiator fins */}
            {isCyberDeck && (
              <>
                <span className="pc-deck-bolt pc-deck-bolt-tl" aria-hidden="true" />
                <span className="pc-deck-bolt pc-deck-bolt-tr" aria-hidden="true" />
                <span className="pc-deck-bolt pc-deck-bolt-bl" aria-hidden="true" />
                <span className="pc-deck-bolt pc-deck-bolt-br" aria-hidden="true" />
              </>
            )}

            {/* AeroBook Pro centered webcam lens dot */}
            {isLaptop && (
              <div className="pc-laptop-cam-row" aria-hidden="true">
                <span className="pc-laptop-cam-dot" />
              </div>
            )}

            <div className="pc-crt-recess">
              {/* Screen Glass / OLED / E-Ink Panel */}
              <div className="pc-crt-glass" onClick={onFocusScreen}>
                {hasCrtEffects && <div className="pc-crt-scanlines" aria-hidden="true" />}
                {!isEink && <div className="pc-crt-vignette" aria-hidden="true" />}
                {!isEink && <div className="pc-crt-reflection" aria-hidden="true" />}
                {isCyberDeck && <div className="pc-deck-reticle" aria-hidden="true" />}

                {/* Compact screen utility bar */}
                <div className="pc-crt-topbar">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="pc-crt-status-pill select-none">
                      <span className="pc-crt-status-dot" aria-hidden="true" />
                      {preset.screenLabel}
                    </span>
                    <span
                      className="pc-crt-caps-pill select-none"
                      data-on={engine.capsLock ? 'true' : 'false'}
                      aria-live="polite"
                    >
                      <span className="pc-crt-caps-dot" aria-hidden="true" />
                      {engine.capsLock ? 'CAPS ON' : 'CAPS'}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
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

                {/* Screen header: dot-matrix on retro CRTs, crisp wordmark on modern displays */}
                <header className="pc-crt-banner">
                  {showDotMatrix ? (
                    <DotMatrixWordmark />
                  ) : (
                    <div className="pc-modern-wordmark select-none">
                      <span>TYPEZ</span>
                    </div>
                  )}

                  {showPromptBar ? (
                    <nav
                      aria-label="Typing session command prompt"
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

            {/* Lower Monitor Bezel Controls */}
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

          {/* Classic 95 Horizontal Desktop Base Plinth */}
          {isBeigeDesktop && (
            <div className="pc-beige-plinth" aria-hidden="true">
              <div className="pc-beige-plinth-left">
                <span className="pc-beige-badge">PC-95</span>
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
              <div className="pc-beige-floppy-35">
                <span className="pc-beige-floppy-slit" />
                <span className="pc-beige-eject" />
              </div>
              <div className="pc-beige-vents">
                <span />
                <span />
                <span />
                <span />
              </div>
            </div>
          )}

          {/* Studio Pro Machined Aluminum Stand */}
          {isStudioPro && (
            <div className="pc-studio-stand" aria-hidden="true">
              <div className="pc-studio-neck" />
              <div className="pc-studio-foot" />
            </div>
          )}
        </section>
      </div>

      {/* ── Bridge: Seamless Laptop Hinge OR Braided/Coiled Keyboard Cable ── */}
      {showKeyboard &&
        (isLaptop ? (
          <div className="pc-laptop-hinge" aria-hidden="true">
            <span className="pc-laptop-hinge-bar" />
          </div>
        ) : (
          <div className="pc-cord-bridge" aria-hidden="true">
            <svg
              viewBox="0 0 820 36"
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
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  className="pc-cable-pulse"
                />
              )}
            </svg>
          </div>
        ))}

      {/* ── Connected Mechanical / Low-Profile Keyboard Chassis ──────────── */}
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
