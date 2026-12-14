import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { cn } from '../../lib/utils'
import ErrorBoundary from '../ErrorBoundary'
import { useGlobalErrors } from '../../context/ErrorContext'
import KeyboardHandsOverlay, { type KeyboardGeometry, type KeyPoint } from './KeyboardHandsOverlay'

/**
 * ANSI 104-key layout, main block only.
 * `w` is width in key units (1u = one standard key). `code` is the
 * KeyboardEvent.code value so highlighting is layout-independent.
 */
interface KeyDef {
  label: string
  code: string
  w?: number
  /** Character this key produces, used to match against the expected char. */
  char?: string
  finger?: Finger
}

type Finger =
  | 'l-pinky'
  | 'l-ring'
  | 'l-middle'
  | 'l-index'
  | 'r-index'
  | 'r-middle'
  | 'r-ring'
  | 'r-pinky'
  | 'thumb'

const FINGER_COLORS: Record<Finger, string> = {
  'l-pinky': 'var(--c-finger-pinky)',
  'l-ring': 'var(--c-finger-ring)',
  'l-middle': 'var(--c-finger-middle)',
  'l-index': 'var(--c-finger-index)',
  'r-index': 'var(--c-finger-index)',
  'r-middle': 'var(--c-finger-middle)',
  'r-ring': 'var(--c-finger-ring)',
  'r-pinky': 'var(--c-finger-pinky)',
  thumb: 'var(--c-finger-thumb)'
}

const ROWS: KeyDef[][] = [
  [
    { label: '`', code: 'Backquote', char: '`', finger: 'l-pinky' },
    { label: '1', code: 'Digit1', char: '1', finger: 'l-pinky' },
    { label: '2', code: 'Digit2', char: '2', finger: 'l-ring' },
    { label: '3', code: 'Digit3', char: '3', finger: 'l-middle' },
    { label: '4', code: 'Digit4', char: '4', finger: 'l-index' },
    { label: '5', code: 'Digit5', char: '5', finger: 'l-index' },
    { label: '6', code: 'Digit6', char: '6', finger: 'r-index' },
    { label: '7', code: 'Digit7', char: '7', finger: 'r-index' },
    { label: '8', code: 'Digit8', char: '8', finger: 'r-middle' },
    { label: '9', code: 'Digit9', char: '9', finger: 'r-ring' },
    { label: '0', code: 'Digit0', char: '0', finger: 'r-pinky' },
    { label: '-', code: 'Minus', char: '-', finger: 'r-pinky' },
    { label: '=', code: 'Equal', char: '=', finger: 'r-pinky' },
    { label: 'Backspace', code: 'Backspace', w: 2, finger: 'r-pinky' }
  ],
  [
    { label: 'Tab', code: 'Tab', w: 1.5, finger: 'l-pinky' },
    { label: 'Q', code: 'KeyQ', char: 'q', finger: 'l-pinky' },
    { label: 'W', code: 'KeyW', char: 'w', finger: 'l-ring' },
    { label: 'E', code: 'KeyE', char: 'e', finger: 'l-middle' },
    { label: 'R', code: 'KeyR', char: 'r', finger: 'l-index' },
    { label: 'T', code: 'KeyT', char: 't', finger: 'l-index' },
    { label: 'Y', code: 'KeyY', char: 'y', finger: 'r-index' },
    { label: 'U', code: 'KeyU', char: 'u', finger: 'r-index' },
    { label: 'I', code: 'KeyI', char: 'i', finger: 'r-middle' },
    { label: 'O', code: 'KeyO', char: 'o', finger: 'r-ring' },
    { label: 'P', code: 'KeyP', char: 'p', finger: 'r-pinky' },
    { label: '[', code: 'BracketLeft', char: '[', finger: 'r-pinky' },
    { label: ']', code: 'BracketRight', char: ']', finger: 'r-pinky' },
    { label: '\\', code: 'Backslash', char: '\\', w: 1.5, finger: 'r-pinky' }
  ],
  [
    { label: 'Caps', code: 'CapsLock', w: 1.75, finger: 'l-pinky' },
    { label: 'A', code: 'KeyA', char: 'a', finger: 'l-pinky' },
    { label: 'S', code: 'KeyS', char: 's', finger: 'l-ring' },
    { label: 'D', code: 'KeyD', char: 'd', finger: 'l-middle' },
    { label: 'F', code: 'KeyF', char: 'f', finger: 'l-index' },
    { label: 'G', code: 'KeyG', char: 'g', finger: 'l-index' },
    { label: 'H', code: 'KeyH', char: 'h', finger: 'r-index' },
    { label: 'J', code: 'KeyJ', char: 'j', finger: 'r-index' },
    { label: 'K', code: 'KeyK', char: 'k', finger: 'r-middle' },
    { label: 'L', code: 'KeyL', char: 'l', finger: 'r-ring' },
    { label: ';', code: 'Semicolon', char: ';', finger: 'r-pinky' },
    { label: "'", code: 'Quote', char: "'", finger: 'r-pinky' },
    { label: 'Enter', code: 'Enter', w: 2.25, finger: 'r-pinky' }
  ],
  [
    { label: 'Shift', code: 'ShiftLeft', w: 2.25, finger: 'l-pinky' },
    { label: 'Z', code: 'KeyZ', char: 'z', finger: 'l-pinky' },
    { label: 'X', code: 'KeyX', char: 'x', finger: 'l-ring' },
    { label: 'C', code: 'KeyC', char: 'c', finger: 'l-middle' },
    { label: 'V', code: 'KeyV', char: 'v', finger: 'l-index' },
    { label: 'B', code: 'KeyB', char: 'b', finger: 'l-index' },
    { label: 'N', code: 'KeyN', char: 'n', finger: 'r-index' },
    { label: 'M', code: 'KeyM', char: 'm', finger: 'r-index' },
    { label: ',', code: 'Comma', char: ',', finger: 'r-middle' },
    { label: '.', code: 'Period', char: '.', finger: 'r-ring' },
    { label: '/', code: 'Slash', char: '/', finger: 'r-pinky' },
    { label: 'Shift', code: 'ShiftRight', w: 2.75, finger: 'r-pinky' }
  ],
  [
    { label: 'Ctrl', code: 'ControlLeft', w: 1.25, finger: 'l-pinky' },
    { label: 'Alt', code: 'AltLeft', w: 1.25, finger: 'l-pinky' },
    { label: 'Space', code: 'Space', char: ' ', w: 6.25, finger: 'thumb' },
    { label: 'Alt', code: 'AltRight', w: 1.25, finger: 'r-pinky' },
    { label: 'Ctrl', code: 'ControlRight', w: 1.25, finger: 'r-pinky' }
  ]
]

/** Home-row keys get a tactile bump marker. */
const HOME_KEYS = new Set(['KeyF', 'KeyJ'])

export type KeyState = 'idle' | 'expected' | 'hit' | 'miss'

/** Shifted US ANSI symbol -> base key char mapping. */
const SHIFTED_SYMBOLS: Record<string, string> = {
  '~': '`',
  '!': '1',
  '@': '2',
  '#': '3',
  $: '4',
  '%': '5',
  '^': '6',
  '&': '7',
  '*': '8',
  '(': '9',
  ')': '0',
  _: '-',
  '+': '=',
  '{': '[',
  '}': ']',
  '|': '\\',
  ':': ';',
  '"': "'",
  '<': ',',
  '>': '.',
  '?': '/'
}

const FLAT_KEYS: KeyDef[] = ROWS.flat()

function resolveExpectedKeys(
  expectedChar: string | undefined,
  capsLock = false
): { key?: KeyDef; shiftCode?: 'ShiftLeft' | 'ShiftRight' } {
  if (!expectedChar) return {}
  const shiftedBase = SHIFTED_SYMBOLS[expectedChar]
  const isUpperLetter = /^[A-Z]$/.test(expectedChar)
  const baseChar = shiftedBase ?? expectedChar.toLowerCase()
  const key = FLAT_KEYS.find((item) => item.char === baseChar)
  if (!key) return {}

  const needsShift = Boolean(shiftedBase) || (isUpperLetter && !capsLock)
  if (!needsShift || !key.finger || key.finger === 'thumb') {
    return { key }
  }
  const shiftCode: 'ShiftLeft' | 'ShiftRight' = key.finger.startsWith('l-')
    ? 'ShiftRight'
    : 'ShiftLeft'
  return { key, shiftCode }
}

interface VirtualKeyboardProps {
  /** Character the user is expected to type next. */
  expectedChar?: string
  /** KeyboardEvent.code of the last physical key pressed. */
  lastCode?: string | null
  /** Whether that last press was correct. */
  lastCorrect?: boolean
  /** Incremented per key press to replay animations on repeated same-finger keys. */
  pressId?: number
  /** Whether Caps Lock is currently active. */
  capsLock?: boolean
  /** Whether the user has started actively typing (keeps hands on home row when idle). */
  typingActive?: boolean
  /** Show per-finger colouring instead of neutral keys. */
  showFingers?: boolean
  /** Per-key accuracy 0-100 for the heat overlay. */
  heat?: Map<string, number>
  /** Draw the animated hands over the keycaps. */
  showHands?: boolean
  /** Render sculpted 3D mechanical keycaps for the computer workstation. */
  variant?: 'default' | 'workstation'
  /** Optional click handler so clicking a virtual key types onto the computer screen. */
  onKeyPress?: (code: string, char?: string) => void
  className?: string
}

export function getFingerForCode(code: string): Finger | undefined {
  for (const row of ROWS) {
    const key = row.find((item) => item.code === code)
    if (key) return key.finger
  }
  return undefined
}

function Hands({
  geometry,
  expectedChar,
  capsLock,
  typingActive,
  pressedCode,
  pressedCorrect,
  pressId
}: {
  geometry: KeyboardGeometry
  expectedChar?: string
  capsLock?: boolean
  typingActive?: boolean
  pressedCode?: string | null
  pressedCorrect?: boolean
  pressId: number
}) {
  const { key: expectedKey, shiftCode } = resolveExpectedKeys(expectedChar, capsLock)
  return (
    <KeyboardHandsOverlay
      geometry={geometry}
      expectedCode={expectedKey?.code}
      expectedFinger={expectedKey?.finger}
      shiftCode={shiftCode}
      typingActive={typingActive}
      pressedCode={pressedCode}
      pressedCorrect={pressedCorrect}
      pressId={pressId}
    />
  )
}

function keyStateFor(
  key: KeyDef,
  expectedCode: string | undefined,
  shiftCode: 'ShiftLeft' | 'ShiftRight' | undefined,
  lastCode: string | null | undefined,
  lastCorrect: boolean | undefined
): KeyState {
  if (lastCode && key.code === lastCode) {
    return lastCorrect ? 'hit' : 'miss'
  }
  if (expectedCode && (key.code === expectedCode || key.code === shiftCode)) {
    return 'expected'
  }
  return 'idle'
}

const Key = memo(function Key({
  def,
  state,
  showFingers,
  heat,
  onKeyPress
}: {
  def: KeyDef
  state: KeyState
  showFingers: boolean
  heat?: number
  onKeyPress?: (code: string, char?: string) => void
}) {
  const isSpace = def.code === 'Space'
  const fingerColor = def.finger ? FINGER_COLORS[def.finger] : undefined

  return (
    <div
      className={cn('vk-key', `vk-${state}`, isSpace && 'vk-space')}
      style={{
        flexGrow: def.w ?? 1,
        flexBasis: 0,
        ['--vk-finger' as string]: showFingers ? fingerColor : undefined,
        ['--vk-heat' as string]:
          heat !== undefined ? `${Math.round(Math.min(100, Math.max(0, heat)))}%` : undefined
      }}
      data-code={def.code}
      role={onKeyPress ? 'button' : undefined}
      tabIndex={onKeyPress ? -1 : undefined}
      aria-label={onKeyPress ? def.label : undefined}
      aria-hidden={onKeyPress ? undefined : true}
      onPointerDown={
        onKeyPress
          ? (event) => {
              event.preventDefault()
              onKeyPress(def.code, def.char)
            }
          : undefined
      }
    >
      {!isSpace && <span className="vk-label">{def.label}</span>}
      {HOME_KEYS.has(def.code) && <span className="vk-bump" />}
    </div>
  )
})

export default function VirtualKeyboard({
  expectedChar,
  lastCode,
  lastCorrect,
  pressId = 0,
  capsLock = false,
  typingActive = false,
  showFingers = false,
  heat,
  className,
  showHands = false,
  variant = 'default',
  onKeyPress
}: VirtualKeyboardProps) {
  const rows = useMemo(() => ROWS, [])
  const expectedTarget = useMemo(
    () => resolveExpectedKeys(expectedChar, capsLock),
    [expectedChar, capsLock]
  )
  const boardRef = useRef<HTMLDivElement>(null)
  const [geometry, setGeometry] = useState<KeyboardGeometry | null>(null)
  const { reportError } = useGlobalErrors()

  useLayoutEffect(() => {
    if (!showHands) {
      setGeometry(null)
      return
    }

    const board = boardRef.current
    if (!board) return

    const measure = () => {
      const boardRect = board.getBoundingClientRect()
      const width = board.clientWidth
      const height = board.clientHeight
      if (!width || !height) return

      const keys: Record<string, KeyPoint> = {}
      board.querySelectorAll<HTMLElement>('.vk-key[data-code]').forEach((key) => {
        const code = key.dataset.code
        if (!code) return
        const rect = key.getBoundingClientRect()
        keys[code] = {
          x: rect.left - boardRect.left - board.clientLeft + rect.width / 2,
          y: rect.top - boardRect.top - board.clientTop + rect.height / 2,
          width: rect.width,
          height: rect.height
        }
      })

      setGeometry((current) => {
        if (
          current &&
          current.width === width &&
          current.height === height &&
          Object.keys(keys).every((code) => {
            const oldKey = current.keys[code]
            const newKey = keys[code]
            return (
              oldKey &&
              oldKey.x === newKey.x &&
              oldKey.y === newKey.y &&
              oldKey.width === newKey.width &&
              oldKey.height === newKey.height
            )
          })
        ) {
          return current
        }
        return { width, height, keys }
      })
    }

    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    if (observer) {
      observer.observe(board)
      board.querySelectorAll('.vk-key').forEach((key) => observer.observe(key))
    }
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [showHands])

  return (
    <div
      className={cn('vk-stage', variant === 'workstation' && 'vk-stage-workstation', className)}
      aria-hidden={onKeyPress ? undefined : true}
    >
      <div ref={boardRef} className="vk-board" data-hands={showHands}>
        {rows.map((row, ri) => (
          <div key={ri} className="vk-row">
            {row.map((def) => (
              <Key
                key={def.code}
                def={def}
                state={keyStateFor(
                  def,
                  expectedTarget.key?.code,
                  expectedTarget.shiftCode,
                  lastCode,
                  lastCorrect
                )}
                showFingers={showFingers}
                heat={heat?.get(def.code)}
                onKeyPress={onKeyPress}
              />
            ))}
          </div>
        ))}
        {showHands && geometry && (
          <ErrorBoundary onError={(error, detail) => reportError(error, 'react', detail)}>
            <Hands
              geometry={geometry}
              expectedChar={expectedChar}
              capsLock={capsLock}
              typingActive={typingActive}
              pressedCode={lastCode}
              pressedCorrect={lastCorrect}
              pressId={pressId}
            />
          </ErrorBoundary>
        )}
      </div>
    </div>
  )
}
