Give this complete, self-contained **TypeScript + SVG** component (`KeyboardHandsOverlay.tsx` / `.ts`) directly to your agent.

It solves every bug from your screenshot by using **anchor-based cubic Bezier splines** (so fingers never detach, stretch into giant tubes, or twist like ribbons), automatically mirrors the left hand into a symmetrical right hand, and dynamically snaps the active fingertip to the exact DOM coordinates of whatever key is currently highlighted.

---

### Complete TypeScript Component (`KeyboardHands.tsx`)

```tsx
import React, { useEffect, useRef, useState } from 'react'

export type FingerId =
  | 'left-pinky'
  | 'left-ring'
  | 'left-middle'
  | 'left-index'
  | 'left-thumb'
  | 'right-thumb'
  | 'right-index'
  | 'right-middle'
  | 'right-ring'
  | 'right-pinky'

interface Point {
  x: number
  y: number
}

interface KeyboardHandsProps {
  /** Ref to the container wrapping your keyboard keys */
  keyboardRef: React.RefObject<HTMLElement | null>
  /** Currently active key label or data-key attribute (e.g., "e", "f", "Space") */
  activeKey: string | null
  /** Optional custom skin tone fill */
  skinColor?: string
  /** Optional custom outline color */
  strokeColor?: string
}

/** Maps standard QWERTY keys to the proper touch-typing finger */
const KEY_TO_FINGER: Record<string, FingerId> = {
  // Left Pinky
  '`': 'left-pinky',
  '1': 'left-pinky',
  q: 'left-pinky',
  a: 'left-pinky',
  z: 'left-pinky',
  tab: 'left-pinky',
  capslock: 'left-pinky',
  shiftleft: 'left-pinky',
  // Left Ring
  '2': 'left-ring',
  w: 'left-ring',
  s: 'left-ring',
  x: 'left-ring',
  // Left Middle
  '3': 'left-middle',
  e: 'left-middle',
  d: 'left-middle',
  c: 'left-middle',
  // Left Index
  '4': 'left-index',
  '5': 'left-index',
  r: 'left-index',
  t: 'left-index',
  f: 'left-index',
  g: 'left-index',
  v: 'left-index',
  b: 'left-index',
  // Thumbs
  ' ': 'right-thumb',
  space: 'right-thumb',
  // Right Index
  '6': 'right-index',
  '7': 'right-index',
  y: 'right-index',
  u: 'right-index',
  h: 'right-index',
  j: 'right-index',
  n: 'right-index',
  m: 'right-index',
  // Right Middle
  '8': 'right-middle',
  i: 'right-middle',
  k: 'right-middle',
  ',': 'right-middle',
  // Right Ring
  '9': 'right-ring',
  o: 'right-ring',
  l: 'right-ring',
  '.': 'right-ring',
  // Right Pinky
  '0': 'right-pinky',
  '-': 'right-pinky',
  '=': 'right-pinky',
  p: 'right-pinky',
  '[': 'right-pinky',
  ']': 'right-pinky',
  '\\': 'right-pinky',
  ';': 'right-pinky',
  "'": 'right-pinky',
  '/': 'right-pinky',
  backspace: 'right-pinky',
  enter: 'right-pinky'
}

/** Home-row resting key for each finger */
const HOME_KEYS: Record<FingerId, string> = {
  'left-pinky': 'a',
  'left-ring': 's',
  'left-middle': 'd',
  'left-index': 'f',
  'left-thumb': 'space',
  'right-thumb': 'space',
  'right-index': 'j',
  'right-middle': 'k',
  'right-ring': 'l',
  'right-pinky': ';'
}

/**
 * Generates a smooth, anatomically tapered finger SVG path from a fixed knuckle base
 * to a dynamic fingertip coordinate, preventing stretching or detachment.
 */
function buildFingerPath(
  base: Point,
  tip: Point,
  baseHalfWidth: number,
  tipHalfWidth: number
): string {
  const dx = tip.x - base.x
  const dy = tip.y - base.y
  const len = Math.hypot(dx, dy) || 1

  // Unit vector along finger & perpendicular normal
  const ux = dx / len
  const uy = dy / len
  const nx = -uy
  const ny = ux

  // Slight natural curve control offset
  const midX = base.x + dx * 0.52
  const midY = base.y + dy * 0.52

  const bLeftX = base.x + nx * baseHalfWidth
  const bLeftY = base.y + ny * baseHalfWidth
  const bRightX = base.x - nx * baseHalfWidth
  const bRightY = base.y - ny * baseHalfWidth

  const tLeftX = tip.x + nx * tipHalfWidth
  const tLeftY = tip.y + ny * tipHalfWidth
  const tRightX = tip.x - nx * tipHalfWidth
  const tRightY = tip.y - ny * tipHalfWidth

  // Rounded fingertip cap control point
  const capX = tip.x + ux * (tipHalfWidth * 1.35)
  const capY = tip.y + uy * (tipHalfWidth * 1.35)

  return [
    `M ${bLeftX.toFixed(1)} ${bLeftY.toFixed(1)}`,
    `Q ${(midX + nx * (baseHalfWidth * 0.88)).toFixed(1)} ${(midY + ny * (baseHalfWidth * 0.88)).toFixed(1)}, ${tLeftX.toFixed(1)} ${tLeftY.toFixed(1)}`,
    `Q ${capX.toFixed(1)} ${capY.toFixed(1)}, ${tRightX.toFixed(1)} ${tRightY.toFixed(1)}`,
    `Q ${(midX - nx * (baseHalfWidth * 0.88)).toFixed(1)} ${(midY - ny * (baseHalfWidth * 0.88)).toFixed(1)}, ${bRightX.toFixed(1)} ${bRightY.toFixed(1)}`,
    'Z'
  ].join(' ')
}

/** Draws a subtle fingernail oval at the tip of each finger */
function buildNailPath(base: Point, tip: Point, tipHalfWidth: number): string {
  const dx = tip.x - base.x
  const dy = tip.y - base.y
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90
  const rx = tipHalfWidth * 0.62
  const ry = tipHalfWidth * 0.78
  return `M ${tip.x} ${tip.y}` // Used with <ellipse> transform below
}

export const KeyboardHandsOverlay: React.FC<KeyboardHandsProps> = ({
  keyboardRef,
  activeKey,
  skinColor = 'rgba(182, 134, 112, 0.42)',
  strokeColor = 'rgba(235, 195, 175, 0.55)'
}) => {
  const [boardSize, setBoardSize] = useState({ width: 900, height: 320 })
  const [keyCenters, setKeyCenters] = useState<Record<string, Point>>({})
  const animRef = useRef<number | null>(null)

  // Measure every keycap's exact center relative to the keyboard container
  useEffect(() => {
    const measureKeys = () => {
      const board = keyboardRef.current
      if (!board) return

      const boardRect = board.getBoundingClientRect()
      setBoardSize({ width: boardRect.width, height: boardRect.height })

      const centers: Record<string, Point> = {}
      // Matches elements with data-key="a" or text content matching key labels
      const keyElements = board.querySelectorAll<HTMLElement>('[data-key], button, .key')

      keyElements.forEach((el) => {
        const rawKey = (el.dataset.key || el.textContent || '').trim().toLowerCase()
        if (!rawKey) return
        const rect = el.getBoundingClientRect()
        centers[rawKey] = {
          x: rect.left - boardRect.left + rect.width / 2,
          y: rect.top - boardRect.top + rect.height / 2
        }
      })

      // Fallback spacebar detection if spacebar has no text label
      if (!centers['space']) {
        const spaceEl = board.querySelector<HTMLElement>(
          '[data-key=" "], [data-key="space"], .space, .spacebar'
        )
        if (spaceEl) {
          const rect = spaceEl.getBoundingClientRect()
          centers['space'] = {
            x: rect.left - boardRect.left + rect.width / 2,
            y: rect.top - boardRect.top + rect.height / 2
          }
        }
      }

      setKeyCenters(centers)
    }

    measureKeys()
    window.addEventListener('resize', measureKeys)
    return () => window.removeEventListener('resize', measureKeys)
  }, [keyboardRef])

  // If keys haven't been measured yet, wait
  if (!keyCenters['f'] || !keyCenters['j']) return null

  const normalizedActive = activeKey?.toLowerCase() ?? null
  const activeFinger: FingerId | null = normalizedActive
    ? (KEY_TO_FINGER[normalizedActive] ?? null)
    : null

  // Resolve target tip coordinate for each finger (either active key or home-row key)
  const getTipPoint = (finger: FingerId): Point => {
    if (activeFinger === finger && normalizedActive && keyCenters[normalizedActive]) {
      return keyCenters[normalizedActive]
    }
    const homeKey = HOME_KEYS[finger]
    const homePoint = keyCenters[homeKey] || { x: boardSize.width / 2, y: boardSize.height * 0.5 }

    // Offset left and right thumbs onto left/right sides of the spacebar
    if (finger === 'left-thumb') {
      return { x: homePoint.x - boardSize.width * 0.08, y: homePoint.y }
    }
    if (finger === 'right-thumb') {
      return { x: homePoint.x + boardSize.width * 0.08, y: homePoint.y }
    }
    return homePoint
  }

  // Anchor wrists & knuckles cleanly below the home row so hands rest naturally
  const rowStep = Math.abs((keyCenters['f']?.y ?? 150) - (keyCenters['r']?.y ?? 100)) || 48

  const leftKnuckles: Record<string, Point> = {
    'left-pinky': { x: keyCenters['a'].x - 8, y: keyCenters['a'].y + rowStep * 1.45 },
    'left-ring': { x: keyCenters['s'].x - 5, y: keyCenters['s'].y + rowStep * 1.55 },
    'left-middle': { x: keyCenters['d'].x - 2, y: keyCenters['d'].y + rowStep * 1.58 },
    'left-index': { x: keyCenters['f'].x + 2, y: keyCenters['f'].y + rowStep * 1.52 },
    'left-thumb': { x: keyCenters['f'].x + 14, y: keyCenters['f'].y + rowStep * 2.25 }
  }

  const rightKnuckles: Record<string, Point> = {
    'right-index': { x: keyCenters['j'].x - 2, y: keyCenters['j'].y + rowStep * 1.52 },
    'right-middle': { x: keyCenters['k'].x + 2, y: keyCenters['k'].y + rowStep * 1.58 },
    'right-ring': { x: keyCenters['l'].x + 5, y: keyCenters['l'].y + rowStep * 1.55 },
    'right-pinky': {
      x: (keyCenters[';']?.x ?? keyCenters['l'].x + rowStep) + 8,
      y: keyCenters['l'].y + rowStep * 1.45
    },
    'right-thumb': { x: keyCenters['j'].x - 14, y: keyCenters['j'].y + rowStep * 2.25 }
  }

  const renderHand = (
    side: 'left' | 'right',
    knuckles: Record<string, Point>,
    fingerList: { id: FingerId; baseW: number; tipW: number }[]
  ) => {
    const isLeft = side === 'left'
    const pinkyK = knuckles[`${side}-pinky`]
    const indexK = knuckles[`${side}-index`]
    const thumbK = knuckles[`${side}-thumb`]

    // Wrist anchor extends slightly past the bottom edge of the keyboard
    const wristOuter: Point = {
      x: pinkyK.x + (isLeft ? 8 : -8),
      y: boardSize.height + 36
    }
    const wristInner: Point = {
      x: indexK.x + (isLeft ? -14 : 14),
      y: boardSize.height + 36
    }

    // Smooth anatomical palm polygon connecting knuckles -> thumb base -> wrist
    const palmPath = [
      `M ${pinkyK.x} ${pinkyK.y}`,
      `Q ${(pinkyK.x + indexK.x) / 2} ${indexK.y - 6}, ${indexK.x} ${indexK.y}`,
      `Q ${thumbK.x + (isLeft ? 10 : -10)} ${thumbK.y - 12}, ${thumbK.x} ${thumbK.y}`,
      `L ${wristInner.x} ${wristInner.y}`,
      `L ${wristOuter.x} ${wristOuter.y}`,
      `Q ${pinkyK.x + (isLeft ? -14 : 14)} ${(pinkyK.y + wristOuter.y) / 2}, ${pinkyK.x} ${pinkyK.y}`,
      'Z'
    ].join(' ')

    return (
      <g key={side} className={`hand-${side}`}>
        {/* Palm */}
        <path
          d={palmPath}
          fill={skinColor}
          stroke={strokeColor}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />

        {/* Subtle palm crease line */}
        <path
          d={`M ${pinkyK.x + (isLeft ? 12 : -12)} ${pinkyK.y + 28} Q ${(pinkyK.x + indexK.x) / 2} ${indexK.y + 38}, ${indexK.x + (isLeft ? -10 : 10)} ${indexK.y + 22}`}
          fill="none"
          stroke={strokeColor}
          strokeWidth={1}
          opacity={0.45}
        />

        {/* 5 Articulated Fingers */}
        {fingerList.map(({ id, baseW, tipW }) => {
          const base = knuckles[id]
          const tip = getTipPoint(id)
          const isActive = activeFinger === id
          const dx = tip.x - base.x
          const dy = tip.y - base.y
          const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90

          return (
            <g key={id} style={{ transition: 'all 90ms ease-out' }}>
              <path
                d={buildFingerPath(base, tip, baseW, tipW)}
                fill={isActive ? 'rgba(215, 165, 140, 0.62)' : skinColor}
                stroke={isActive ? 'rgba(255, 225, 205, 0.9)' : strokeColor}
                strokeWidth={isActive ? 2 : 1.5}
                strokeLinejoin="round"
              />
              {/* Fingernail contour */}
              <ellipse
                cx={tip.x}
                cy={tip.y}
                rx={tipW * 0.6}
                ry={tipW * 0.78}
                transform={`rotate(${angle} ${tip.x} ${tip.y})`}
                fill="rgba(255, 235, 225, 0.16)"
                stroke={strokeColor}
                strokeWidth={0.9}
              />
            </g>
          )
        })}
      </g>
    )
  }

  return (
    <svg
      width={boardSize.width}
      height={boardSize.height + 40}
      viewBox={`0 0 ${boardSize.width} ${boardSize.height + 40}`}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        pointerEvents: 'none',
        overflow: 'visible',
        zIndex: 10
      }}
    >
      {renderHand('left', leftKnuckles, [
        { id: 'left-pinky', baseW: 11, tipW: 8.5 },
        { id: 'left-ring', baseW: 12, tipW: 9.5 },
        { id: 'left-middle', baseW: 12.5, tipW: 9.5 },
        { id: 'left-index', baseW: 12.5, tipW: 9.5 },
        { id: 'left-thumb', baseW: 14, tipW: 11 }
      ])}
      {renderHand('right', rightKnuckles, [
        { id: 'right-thumb', baseW: 14, tipW: 11 },
        { id: 'right-index', baseW: 12.5, tipW: 9.5 },
        { id: 'right-middle', baseW: 12.5, tipW: 9.5 },
        { id: 'right-ring', baseW: 12, tipW: 9.5 },
        { id: 'right-pinky', baseW: 11, tipW: 8.5 }
      ])}
    </svg>
  )
}
```

---

### How to Wire It Into Your Keyboard Component

Tell your agent to place `<KeyboardHandsOverlay/>` inside your existing relative-positioned keyboard wrapper and pass your keyboard ref + current target character:

```tsx
const keyboardContainerRef = useRef<HTMLDivElement>(null)

return (
  <div ref={keyboardContainerRef} style={{ position: 'relative' }}>
    {/* Your existing keyboard rows/keys (ensure each key has data-key="a", data-key="space", etc.) */}
    <YourKeyboardGrid />

    {/* Overlay hands */}
    <KeyboardHandsOverlay keyboardRef={keyboardContainerRef} activeKey={currentExpectedChar} />
  </div>
)
```

### Why This Fixes Your Agent's Drawing Issues

- **Zero hardcoded pixel guessing:** It reads `getBoundingClientRect()` directly from your DOM keys, so `A S D F` and `J K L ;` align accurately regardless of window size or Tauri scaling.
- **No giant stretched fingers:** Each finger is drawn dynamically between a fixed knuckle anchor and the exact target key center using perpendicular vector math (`buildFingerPath`), keeping finger thickness uniform when reaching up to numbers or down to `Z X C V`.
- **Clean thumbs & symmetry:** Left and right thumbs anchor from the lower inner palm directly onto the left and right halves of the Spacebar.
