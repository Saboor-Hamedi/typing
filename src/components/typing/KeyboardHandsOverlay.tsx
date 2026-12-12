import { motion, useReducedMotion } from 'framer-motion'

export type KeyPoint = { x: number; y: number; width: number; height: number }
export type KeyboardGeometry = { width: number; height: number; keys: Record<string, KeyPoint> }

type HandSide = 'left' | 'right'
type HandFingerId =
  | 'l-pinky'
  | 'l-ring'
  | 'l-middle'
  | 'l-index'
  | 'l-thumb'
  | 'r-index'
  | 'r-middle'
  | 'r-ring'
  | 'r-pinky'
  | 'r-thumb'

interface FingerDefinition {
  id: HandFingerId
  side: HandSide
  homeCode: string
  baseOffsetX: number
  baseOffsetY: number
  baseWidth: number
  tipWidth: number
}

interface KeyboardHandsOverlayProps {
  geometry: KeyboardGeometry
  expectedCode?: string
  expectedFinger?: string
  pressedCode?: string | null
  pressId: number
}

const FINGERS: FingerDefinition[] = [
  {
    id: 'l-pinky',
    side: 'left',
    homeCode: 'KeyA',
    baseOffsetX: -0.12,
    baseOffsetY: 1.45,
    baseWidth: 0.24,
    tipWidth: 0.16
  },
  {
    id: 'l-ring',
    side: 'left',
    homeCode: 'KeyS',
    baseOffsetX: -0.06,
    baseOffsetY: 1.52,
    baseWidth: 0.27,
    tipWidth: 0.18
  },
  {
    id: 'l-middle',
    side: 'left',
    homeCode: 'KeyD',
    baseOffsetX: 0,
    baseOffsetY: 1.58,
    baseWidth: 0.29,
    tipWidth: 0.19
  },
  {
    id: 'l-index',
    side: 'left',
    homeCode: 'KeyF',
    baseOffsetX: 0.07,
    baseOffsetY: 1.52,
    baseWidth: 0.28,
    tipWidth: 0.19
  },
  {
    id: 'l-thumb',
    side: 'left',
    homeCode: 'KeyF',
    baseOffsetX: 0.2,
    baseOffsetY: 2.05,
    baseWidth: 0.34,
    tipWidth: 0.23
  },
  {
    id: 'r-index',
    side: 'right',
    homeCode: 'KeyJ',
    baseOffsetX: -0.07,
    baseOffsetY: 1.52,
    baseWidth: 0.28,
    tipWidth: 0.19
  },
  {
    id: 'r-middle',
    side: 'right',
    homeCode: 'KeyK',
    baseOffsetX: 0,
    baseOffsetY: 1.58,
    baseWidth: 0.29,
    tipWidth: 0.19
  },
  {
    id: 'r-ring',
    side: 'right',
    homeCode: 'KeyL',
    baseOffsetX: 0.06,
    baseOffsetY: 1.52,
    baseWidth: 0.27,
    tipWidth: 0.18
  },
  {
    id: 'r-pinky',
    side: 'right',
    homeCode: 'Semicolon',
    baseOffsetX: 0.12,
    baseOffsetY: 1.45,
    baseWidth: 0.24,
    tipWidth: 0.16
  },
  {
    id: 'r-thumb',
    side: 'right',
    homeCode: 'KeyJ',
    baseOffsetX: -0.2,
    baseOffsetY: 2.05,
    baseWidth: 0.34,
    tipWidth: 0.23
  }
]

type Point = { x: number; y: number }

function fingerBase(
  definition: FingerDefinition,
  geometry: KeyboardGeometry,
  rowStep: number,
  unit: number
): Point {
  const home = geometry.keys[definition.homeCode]
  return {
    x: home.x + definition.baseOffsetX * unit,
    y: home.y + definition.baseOffsetY * rowStep
  }
}

function buildFingerPath(
  base: Point,
  tip: Point,
  baseHalfWidth: number,
  tipHalfWidth: number
): string {
  const dx = tip.x - base.x
  const dy = tip.y - base.y
  const length = Math.hypot(dx, dy) || 1
  const ux = dx / length
  const uy = dy / length
  const nx = -uy
  const ny = ux
  const midX = base.x + dx * 0.52
  const midY = base.y + dy * 0.52
  const leftBase = { x: base.x + nx * baseHalfWidth, y: base.y + ny * baseHalfWidth }
  const rightBase = { x: base.x - nx * baseHalfWidth, y: base.y - ny * baseHalfWidth }
  const leftTip = { x: tip.x + nx * tipHalfWidth, y: tip.y + ny * tipHalfWidth }
  const rightTip = { x: tip.x - nx * tipHalfWidth, y: tip.y - ny * tipHalfWidth }
  const leftControl = {
    x: midX + nx * baseHalfWidth * 0.82,
    y: midY + ny * baseHalfWidth * 0.82
  }
  const rightControl = {
    x: midX - nx * baseHalfWidth * 0.82,
    y: midY - ny * baseHalfWidth * 0.82
  }
  const point = (value: number) => value.toFixed(1)

  return [
    `M ${point(leftBase.x)} ${point(leftBase.y)}`,
    `Q ${point(leftControl.x)} ${point(leftControl.y)} ${point(leftTip.x)} ${point(leftTip.y)}`,
    `Q ${point(tip.x)} ${point(tip.y)} ${point(rightTip.x)} ${point(rightTip.y)}`,
    `Q ${point(rightControl.x)} ${point(rightControl.y)} ${point(rightBase.x)} ${point(rightBase.y)}`,
    'Z'
  ].join(' ')
}

function buildPalmPath(
  pinky: Point,
  index: Point,
  thumb: Point,
  side: HandSide,
  wristBottom: number,
  unit: number
): string {
  const direction = side === 'left' ? 1 : -1
  const centerX = (pinky.x + index.x) / 2
  const wristCenter = centerX + direction * unit * 0.18
  const wristHalfWidth = unit * 1.08
  const wristOuter = wristCenter - direction * wristHalfWidth
  const wristInner = wristCenter + direction * wristHalfWidth
  const palmBottom = Math.max(pinky.y, index.y) + unit * 1.15
  const topCurveY = Math.min(pinky.y, index.y) - unit * 0.28

  return [
    `M ${pinky.x} ${pinky.y}`,
    `Q ${centerX} ${topCurveY} ${index.x} ${index.y}`,
    `C ${index.x + direction * unit * 0.2} ${index.y + unit * 0.35} ${thumb.x + direction * unit * 0.4} ${thumb.y - unit * 0.25} ${thumb.x} ${thumb.y}`,
    `C ${thumb.x + direction * unit * 0.48} ${thumb.y + unit * 0.38} ${wristInner} ${palmBottom} ${wristInner} ${wristBottom - unit * 0.18}`,
    `Q ${wristCenter} ${wristBottom + unit * 0.04} ${wristOuter} ${wristBottom}`,
    `C ${wristOuter} ${palmBottom + unit * 0.12} ${pinky.x - direction * unit * 0.34} ${pinky.y + unit * 0.46} ${pinky.x} ${pinky.y} Z`
  ].join(' ')
}

function buildFingerCrease(base: Point, tip: Point, halfWidth: number): string {
  const x = base.x + (tip.x - base.x) * 0.62
  const y = base.y + (tip.y - base.y) * 0.62
  return `M ${x - halfWidth * 0.42} ${y} Q ${x} ${y + 1.2} ${x + halfWidth * 0.42} ${y}`
}

export default function KeyboardHandsOverlay({
  geometry,
  expectedCode,
  expectedFinger,
  pressedCode,
  pressId
}: KeyboardHandsOverlayProps) {
  const shouldReduceMotion = useReducedMotion()
  const space = geometry.keys.Space
  const keyF = geometry.keys.KeyF
  const keyJ = geometry.keys.KeyJ
  const rowStep = keyF && geometry.keys.KeyT ? Math.abs(keyF.y - geometry.keys.KeyT.y) : 0
  const unit = keyF?.width ?? 0
  if (!space || !keyF || !keyJ || !rowStep || !unit) return null

  const extension = Math.round(unit * 0.8)
  const wristBottom = geometry.height + extension
  const activeId =
    expectedFinger === 'thumb'
      ? 'r-thumb'
      : FINGERS.find((finger) => finger.id === expectedFinger)?.id
  const pressedKey = pressedCode ? geometry.keys[pressedCode] : undefined
  const hands: HandSide[] = ['left', 'right']

  return (
    <svg
      className="vk-hands"
      viewBox={`0 0 ${geometry.width} ${geometry.height + extension}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      style={{ height: geometry.height + extension }}
    >
      {hands.map((side) => {
        const definitions = FINGERS.filter((finger) => finger.side === side)
        const bases = new Map(
          definitions.map((finger) => [finger.id, fingerBase(finger, geometry, rowStep, unit)])
        )
        const pinkyId: HandFingerId = side === 'left' ? 'l-pinky' : 'r-pinky'
        const indexId: HandFingerId = side === 'left' ? 'l-index' : 'r-index'
        const thumbId: HandFingerId = side === 'left' ? 'l-thumb' : 'r-thumb'
        const pinkyBase = bases.get(pinkyId)
        const indexBase = bases.get(indexId)
        const thumbBase = bases.get(thumbId)
        if (!pinkyBase || !indexBase || !thumbBase) return null
        const thumbDirection = side === 'left' ? -1 : 1
        const palm = buildPalmPath(pinkyBase, indexBase, thumbBase, side, wristBottom, unit)

        return (
          <g id={`${side}-hand`} key={side}>
            <path className="vk-hand-shape" d={palm} />
            {definitions.map((finger) => {
              const base = bases.get(finger.id)
              const home = geometry.keys[finger.homeCode]
              if (!base || !home) return null

              const isThumb = finger.id.endsWith('thumb')
              const homeTip = isThumb
                ? { x: space.x + thumbDirection * space.width * 0.31, y: space.y }
                : { x: home.x, y: home.y }
              const activeThumbTarget =
                isThumb && expectedCode === 'Space'
                  ? { x: space.x + thumbDirection * space.width * 0.31, y: space.y }
                  : undefined
              const target =
                activeId === finger.id && expectedCode && geometry.keys[expectedCode]
                  ? (activeThumbTarget ?? geometry.keys[expectedCode])
                  : homeTip
              const baseHalfWidth = unit * finger.baseWidth
              const tipHalfWidth = unit * finger.tipWidth
              const angle = (Math.atan2(target.y - base.y, target.x - base.x) * 180) / Math.PI + 90
              const nailX = target.x
              const nailY = target.y
              const fingerPath = buildFingerPath(base, target, baseHalfWidth, tipHalfWidth)

              return (
                <g key={finger.id}>
                  <motion.path
                    className="vk-hand-finger"
                    d={fingerPath}
                    initial={false}
                    animate={{ d: fingerPath }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.13, ease: 'easeOut' }}
                  />
                  <motion.path
                    className="vk-hand-crease"
                    d={buildFingerCrease(base, target, baseHalfWidth)}
                    initial={false}
                    animate={{ d: buildFingerCrease(base, target, baseHalfWidth) }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.13, ease: 'easeOut' }}
                  />
                  <motion.ellipse
                    className="vk-hand-nail"
                    cx={nailX}
                    cy={nailY}
                    rx={tipHalfWidth * 0.62}
                    ry={tipHalfWidth * 0.78}
                    initial={false}
                    animate={{ cx: nailX, cy: nailY, rotate: angle }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.13, ease: 'easeOut' }}
                    style={{ transformOrigin: `${nailX}px ${nailY}px` }}
                  />
                </g>
              )
            })}
            <path
              className="vk-hand-palm-crease"
              d={`M ${pinkyBase.x + unit * 0.35} ${pinkyBase.y + unit * 1.18} Q ${(pinkyBase.x + indexBase.x) / 2} ${pinkyBase.y + unit * 1.42} ${indexBase.x - unit * 0.3} ${indexBase.y + unit * 1.15}`}
            />
            <path
              className="vk-hand-palm-crease"
              d={`M ${pinkyBase.x + unit * 0.62} ${pinkyBase.y + unit * 1.62} Q ${(pinkyBase.x + indexBase.x) / 2} ${pinkyBase.y + unit * 1.82} ${indexBase.x - unit * 0.48} ${indexBase.y + unit * 1.58}`}
            />
          </g>
        )
      })}

      {pressedKey && (
        <g
          key={pressId}
          className="vk-press-target"
          style={{ transform: `translate(${pressedKey.x}px, ${pressedKey.y}px)` }}
        >
          <circle r={Math.min(pressedKey.width, pressedKey.height) * 0.28} />
        </g>
      )}
    </svg>
  )
}
