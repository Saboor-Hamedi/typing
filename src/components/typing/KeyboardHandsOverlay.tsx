import { useEffect, useId, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

export type KeyPoint = { x: number; y: number; width: number; height: number }
export type KeyboardGeometry = { width: number; height: number; keys: Record<string, KeyPoint> }

type HandSide = 'left' | 'right'
type MainFingerSlot = 'pinky' | 'ring' | 'middle' | 'index'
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

interface Point {
  x: number
  y: number
}

interface FingerConfig {
  id: HandFingerId
  side: HandSide
  slot: MainFingerSlot | 'thumb'
  homeCode: string
  /** Resting fingertip offset relative to home key (in multiples of unit / rowStep). */
  restOffsetX: number
  restOffsetY: number
  /** MCP knuckle anchor relative to home key (in multiples of unit / rowStep). */
  mcpOffsetX: number
  mcpOffsetY: number
  /** Subtle organic curve toward hand midline (+ = inward). */
  naturalBend: number
  /** Slender line-art half-widths in key units (u). */
  baseHalf: number
  pipHalf: number
  tipHalf: number
}

interface KeyboardHandsOverlayProps {
  geometry: KeyboardGeometry
  expectedCode?: string
  expectedFinger?: string
  shiftCode?: 'ShiftLeft' | 'ShiftRight'
  typingActive?: boolean
  pressedCode?: string | null
  pressedCorrect?: boolean
  pressId: number
}

/**
 * Anatomically proportioned slender line-art hands:
 * - Slim, graceful fingers with natural close spacing and tight V-shaped webbing
 * - Crisp, clearly visible curved fingernails on all 10 fingertips
 * - Forward-angled dynamic thumbs: hovering at the front edge of Spacebar at rest,
 *   pressing cleanly down onto Space on strike (never pointing backward or sliding)
 */
const FINGER_CONFIGS: FingerConfig[] = [
  {
    id: 'l-pinky',
    side: 'left',
    slot: 'pinky',
    homeCode: 'KeyA',
    restOffsetX: 0.36,
    restOffsetY: 0.08,
    mcpOffsetX: 0.72,
    mcpOffsetY: 1.46,
    naturalBend: 0.01,
    baseHalf: 0.285,
    pipHalf: 0.23,
    tipHalf: 0.184
  },
  {
    id: 'l-ring',
    side: 'left',
    slot: 'ring',
    homeCode: 'KeyS',
    restOffsetX: 0.12,
    restOffsetY: -0.02,
    mcpOffsetX: 0.26,
    mcpOffsetY: 1.35,
    naturalBend: 0.005,
    baseHalf: 0.298,
    pipHalf: 0.242,
    tipHalf: 0.194
  },
  {
    id: 'l-middle',
    side: 'left',
    slot: 'middle',
    homeCode: 'KeyD',
    restOffsetX: -0.1,
    restOffsetY: -0.08,
    mcpOffsetX: -0.19,
    mcpOffsetY: 1.29,
    naturalBend: 0.001,
    baseHalf: 0.306,
    pipHalf: 0.248,
    tipHalf: 0.198
  },
  {
    id: 'l-index',
    side: 'left',
    slot: 'index',
    homeCode: 'KeyF',
    restOffsetX: -0.32,
    restOffsetY: 0.05,
    mcpOffsetX: -0.64,
    mcpOffsetY: 1.38,
    naturalBend: -0.004,
    baseHalf: 0.298,
    pipHalf: 0.24,
    tipHalf: 0.192
  },
  {
    id: 'l-thumb',
    side: 'left',
    slot: 'thumb',
    homeCode: 'KeyF',
    restOffsetX: 0.68,
    restOffsetY: -0.02,
    mcpOffsetX: -0.12,
    mcpOffsetY: 2.28,
    naturalBend: 0.02,
    baseHalf: 0.296,
    pipHalf: 0.242,
    tipHalf: 0.194
  },
  {
    id: 'r-index',
    side: 'right',
    slot: 'index',
    homeCode: 'KeyJ',
    restOffsetX: 0.32,
    restOffsetY: 0.05,
    mcpOffsetX: 0.64,
    mcpOffsetY: 1.38,
    naturalBend: -0.004,
    baseHalf: 0.298,
    pipHalf: 0.24,
    tipHalf: 0.192
  },
  {
    id: 'r-middle',
    side: 'right',
    slot: 'middle',
    homeCode: 'KeyK',
    restOffsetX: 0.1,
    restOffsetY: -0.08,
    mcpOffsetX: 0.19,
    mcpOffsetY: 1.29,
    naturalBend: 0.001,
    baseHalf: 0.306,
    pipHalf: 0.248,
    tipHalf: 0.198
  },
  {
    id: 'r-ring',
    side: 'right',
    slot: 'ring',
    homeCode: 'KeyL',
    restOffsetX: -0.12,
    restOffsetY: -0.02,
    mcpOffsetX: -0.26,
    mcpOffsetY: 1.35,
    naturalBend: 0.005,
    baseHalf: 0.298,
    pipHalf: 0.242,
    tipHalf: 0.194
  },
  {
    id: 'r-pinky',
    side: 'right',
    slot: 'pinky',
    homeCode: 'Semicolon',
    restOffsetX: -0.36,
    restOffsetY: 0.08,
    mcpOffsetX: -0.72,
    mcpOffsetY: 1.46,
    naturalBend: 0.01,
    baseHalf: 0.285,
    pipHalf: 0.23,
    tipHalf: 0.184
  },
  {
    id: 'r-thumb',
    side: 'right',
    slot: 'thumb',
    homeCode: 'KeyJ',
    restOffsetX: -0.68,
    restOffsetY: -0.02,
    mcpOffsetX: 0.12,
    mcpOffsetY: 2.28,
    naturalBend: 0.02,
    baseHalf: 0.296,
    pipHalf: 0.242,
    tipHalf: 0.194
  }
]

const FINGER_BY_ID = Object.fromEntries(
  FINGER_CONFIGS.map((finger) => [finger.id, finger])
) as Record<HandFingerId, FingerConfig>

const CODE_TO_FINGER: Record<string, HandFingerId> = {
  Backquote: 'l-pinky',
  Digit1: 'l-pinky',
  Tab: 'l-pinky',
  KeyQ: 'l-pinky',
  CapsLock: 'l-pinky',
  KeyA: 'l-pinky',
  ShiftLeft: 'l-pinky',
  KeyZ: 'l-pinky',
  ControlLeft: 'l-pinky',
  AltLeft: 'l-pinky',
  Digit2: 'l-ring',
  KeyW: 'l-ring',
  KeyS: 'l-ring',
  KeyX: 'l-ring',
  Digit3: 'l-middle',
  KeyE: 'l-middle',
  KeyD: 'l-middle',
  KeyC: 'l-middle',
  Digit4: 'l-index',
  Digit5: 'l-index',
  KeyR: 'l-index',
  KeyT: 'l-index',
  KeyF: 'l-index',
  KeyG: 'l-index',
  KeyV: 'l-index',
  KeyB: 'l-index',
  Digit6: 'r-index',
  Digit7: 'r-index',
  KeyY: 'r-index',
  KeyU: 'r-index',
  KeyH: 'r-index',
  KeyJ: 'r-index',
  KeyN: 'r-index',
  KeyM: 'r-index',
  Digit8: 'r-middle',
  KeyI: 'r-middle',
  KeyK: 'r-middle',
  Comma: 'r-middle',
  Digit9: 'r-ring',
  KeyO: 'r-ring',
  KeyL: 'r-ring',
  Period: 'r-ring',
  Digit0: 'r-pinky',
  Minus: 'r-pinky',
  Equal: 'r-pinky',
  Backspace: 'r-pinky',
  KeyP: 'r-pinky',
  BracketLeft: 'r-pinky',
  BracketRight: 'r-pinky',
  Backslash: 'r-pinky',
  Semicolon: 'r-pinky',
  Quote: 'r-pinky',
  Enter: 'r-pinky',
  Slash: 'r-pinky',
  ShiftRight: 'r-pinky',
  AltRight: 'r-pinky',
  ControlRight: 'r-pinky',
  Space: 'r-thumb'
}

interface FingerAnimState {
  x: number
  y: number
  press: number
  active: number
}

interface PalmAnimState {
  dx: number
  dy: number
}

interface HandsAnimState {
  fingers: Record<HandFingerId, FingerAnimState>
  palms: Record<HandSide, PalmAnimState>
}

interface StrikeImpulse {
  code: string
  at: number
}

/** Fast, crisp tap impulse that stays clean even at 180+ WPM (55ms/key). */
const BASE_STRIKE_MS = 76
const MIN_STRIKE_MS = 44

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function fmt(n: number): string {
  return n.toFixed(1)
}

function add(a: Point, b: Point): Point {
  return { x: a.x + b.x, y: a.y + b.y }
}

function sub(a: Point, b: Point): Point {
  return { x: a.x - b.x, y: a.y - b.y }
}

function scale(v: Point, s: number): Point {
  return { x: v.x * s, y: v.y * s }
}

function lerpPoint(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

function unitVec(from: Point, to: Point): { u: Point; len: number } {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const len = Math.hypot(dx, dy) || 1
  return { u: { x: dx / len, y: dy / len }, len }
}

function traceSmoothChain(points: Point[], tension = 0.2): string[] {
  const cmds: string[] = []
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[Math.min(points.length - 1, i + 2)]
    const c1x = p1.x + (p2.x - p0.x) * tension
    const c1y = p1.y + (p2.y - p0.y) * tension
    const c2x = p2.x - (p3.x - p1.x) * tension
    const c2y = p2.y - (p3.y - p1.y) * tension
    cmds.push(`C ${fmt(c1x)} ${fmt(c1y)}, ${fmt(c2x)} ${fmt(c2y)}, ${fmt(p2.x)} ${fmt(p2.y)}`)
  }
  return cmds
}

function restTipFor(
  finger: FingerConfig,
  geometry: KeyboardGeometry,
  rowStep: number,
  unit: number
): Point {
  const home = geometry.keys[finger.homeCode]
  const space = geometry.keys.Space
  if (finger.slot === 'thumb') {
    return {
      x: home.x + finger.restOffsetX * unit,
      y: space.y + finger.restOffsetY * rowStep
    }
  }
  return {
    x: home.x + finger.restOffsetX * unit,
    y: home.y + finger.restOffsetY * rowStep
  }
}

function keyTargetPoint(
  finger: FingerConfig,
  code: string,
  geometry: KeyboardGeometry,
  rowStep: number,
  unit: number
): Point {
  const key = geometry.keys[code]
  if (!key) return restTipFor(finger, geometry, rowStep, unit)
  if (code === 'Space') {
    const home = geometry.keys[finger.homeCode]
    const mirror = finger.side === 'left' ? 1 : -1
    // Direct, crisp Spacebar press aligned with the natural forward-angled thumb
    return {
      x: home.x + mirror * 0.88 * unit,
      y: key.y - 0.06 * rowStep
    }
  }
  if (code === 'ShiftLeft' || code === 'Tab' || code === 'CapsLock') {
    return { x: key.x + key.width * 0.16, y: key.y }
  }
  if (code === 'ShiftRight' || code === 'Backspace' || code === 'Enter' || code === 'Backslash') {
    return { x: key.x - key.width * 0.16, y: key.y }
  }
  return { x: key.x, y: key.y }
}

function resolveExpectedFingerId(
  expectedFinger?: string,
  expectedCode?: string
): HandFingerId | undefined {
  if (expectedFinger === 'thumb') return 'r-thumb'
  if (expectedFinger && expectedFinger in FINGER_BY_ID) {
    return expectedFinger as HandFingerId
  }
  if (expectedCode && expectedCode in CODE_TO_FINGER) {
    return CODE_TO_FINGER[expectedCode]
  }
  return undefined
}

interface FingerGeometry {
  id: HandFingerId
  slot: MainFingerSlot | 'thumb'
  base: Point
  tip: Point
  u: Point
  outerN: Point
  innerN: Point
  len: number
  baseHalf: number
  pipHalf: number
  tipHalf: number
  outerBase: Point
  innerBase: Point
  outerShoulder: Point
  innerShoulder: Point
  apex: Point
  outerChain: Point[]
  innerChain: Point[]
  press: number
  active: number
}

function buildFingerGeometry(
  cfg: FingerConfig,
  base: Point,
  tip: Point,
  unit: number,
  rowStep: number,
  press: number,
  active: number,
  curlFactor = 0
): FingerGeometry {
  const mirror = cfg.side === 'left' ? 1 : -1
  // Zoomed-out, slender, natural human finger scale
  const fingerScale = Math.min(unit, rowStep * 1.02) * 0.84
  const pressPad = 1 + press * 0.05
  const curlMid = 1 + curlFactor * 0.065
  const baseHalf = cfg.baseHalf * fingerScale
  const pipHalf = cfg.pipHalf * fingerScale * curlMid
  const tipHalf = cfg.tipHalf * fingerScale * pressPad

  const isThumb = cfg.slot === 'thumb'

  // Seat the fingertip pad center squarely on the target key so the rounded apex stays inside the button
  const rawDir = unitVec(base, tip)
  const seatedTip = sub(tip, scale(rawDir.u, tipHalf * (isThumb ? 0.18 : 0.24)))
  const { u, len } = unitVec(base, seatedTip)
  const rightN: Point = { x: -u.y, y: u.x }
  const innerN = scale(rightN, mirror)
  const outerN = scale(rightN, -mirror)

  // Slender, clean tapered human phalanx profile (no bulky mid-finger swell)
  const stations: Array<{ t: number; hw: number; bend: number }> = isThumb
    ? [
        { t: 0.0, hw: baseHalf, bend: 0 },
        { t: 0.28, hw: baseHalf * 0.88, bend: cfg.naturalBend * 0.5 },
        { t: 0.56, hw: pipHalf * 0.94, bend: cfg.naturalBend * 0.85 },
        { t: 0.84, hw: tipHalf * 0.99, bend: cfg.naturalBend * 0.35 }
      ]
    : [
        { t: 0.0, hw: baseHalf, bend: 0 },
        { t: 0.24, hw: pipHalf * 1.06, bend: cfg.naturalBend * 0.45 },
        { t: 0.54, hw: pipHalf * 0.94, bend: cfg.naturalBend * 0.85 },
        { t: 0.78, hw: (pipHalf + tipHalf) * 0.46, bend: cfg.naturalBend * 0.55 },
        { t: 0.91, hw: tipHalf * 0.97, bend: cfg.naturalBend * 0.2 }
      ]

  const outerChain: Point[] = []
  const innerChain: Point[] = []

  for (const st of stations) {
    const spine = add(add(base, scale(u, len * st.t)), scale(innerN, len * st.bend))
    outerChain.push(add(spine, scale(outerN, st.hw)))
    innerChain.push(add(spine, scale(innerN, st.hw)))
  }

  const apex = add(seatedTip, scale(u, tipHalf * (isThumb ? 0.46 : 0.42)))

  return {
    id: cfg.id,
    slot: cfg.slot,
    base,
    tip: seatedTip,
    u,
    outerN,
    innerN,
    len,
    baseHalf,
    pipHalf,
    tipHalf,
    outerBase: outerChain[0],
    innerBase: innerChain[0],
    outerShoulder: outerChain[outerChain.length - 1],
    innerShoulder: innerChain[innerChain.length - 1],
    apex,
    outerChain,
    innerChain: [...innerChain].reverse(),
    press,
    active
  }
}

function traceFingerContour(fg: FingerGeometry): string[] {
  const isThumb = fg.slot === 'thumb'
  const capOut = fg.tipHalf * (isThumb ? 0.54 : 0.48)
  const capSide = fg.tipHalf * (isThumb ? 0.62 : 0.58)

  const cTip1 = add(fg.outerShoulder, scale(fg.u, capOut))
  const cTip2 = add(fg.apex, scale(fg.outerN, capSide))
  const cTip3 = add(fg.apex, scale(fg.innerN, capSide))
  const cTip4 = add(fg.innerShoulder, scale(fg.u, capOut))

  return [
    ...traceSmoothChain(fg.outerChain, 0.2),
    `C ${fmt(cTip1.x)} ${fmt(cTip1.y)}, ${fmt(cTip2.x)} ${fmt(cTip2.y)}, ${fmt(fg.apex.x)} ${fmt(fg.apex.y)}`,
    `C ${fmt(cTip3.x)} ${fmt(cTip3.y)}, ${fmt(cTip4.x)} ${fmt(cTip4.y)}, ${fmt(fg.innerShoulder.x)} ${fmt(fg.innerShoulder.y)}`,
    ...traceSmoothChain(fg.innerChain, 0.2)
  ]
}

function traceInterdigitalWeb(a: FingerGeometry, b: FingerGeometry, unit: number): string {
  // High, tightly-curved natural V-arch flowing tangentially out of finger a and into finger b
  const drop = unit * 0.11
  const c1 = sub(a.innerBase, scale(a.u, drop))
  const c2 = sub(b.outerBase, scale(b.u, drop))
  return `C ${fmt(c1.x)} ${fmt(c1.y)}, ${fmt(c2.x)} ${fmt(c2.y)}, ${fmt(b.outerBase.x)} ${fmt(b.outerBase.y)}`
}

interface NailLineArt {
  outline: string
  freeEdge: string
  active: number
  press: number
}

/**
 * Organic human fingernail (smooth squoval-almond Bezier contour, inset naturally
 * inside the fingertip with a soft curved cuticle and delicate lunula/edge sheen).
 */
function buildNailLineArt(fg: FingerGeometry, isThumb: boolean): NailLineArt {
  // Compact, anatomically inset human nail plate (skin remains visible around sides & tip)
  const nailLen = fg.tipHalf * (isThumb ? 0.92 : 0.94)
  const nailHalfW = fg.tipHalf * (isThumb ? 0.54 : 0.56)

  // Thumb is viewed at an oblique typing angle, so its nail sits gently toward the outer side
  const lateralShift = isThumb ? scale(fg.outerN, fg.tipHalf * 0.14) : { x: 0, y: 0 }
  const center = add(add(fg.tip, scale(fg.u, fg.tipHalf * (isThumb ? 0.02 : 0.01))), lateralShift)

  const top = add(center, scale(fg.u, nailLen * 0.46))
  const bottom = sub(center, scale(fg.u, nailLen * 0.48))

  // Smoothly tapered sides (wider near fingertip, gently narrower at cuticle)
  const oMid = add(add(center, scale(fg.u, nailLen * 0.06)), scale(fg.outerN, nailHalfW))
  const iMid = add(add(center, scale(fg.u, nailLen * 0.06)), scale(fg.innerN, nailHalfW))

  // Continuous 4-curve organic human nail contour (zero harsh straight edges)
  const outline = [
    `M ${fmt(bottom.x)} ${fmt(bottom.y)}`,
    `C ${fmt(bottom.x + fg.outerN.x * nailHalfW * 0.78)} ${fmt(bottom.y + fg.outerN.y * nailHalfW * 0.78)}, ${fmt(oMid.x - fg.u.x * nailLen * 0.28)} ${fmt(oMid.y - fg.u.y * nailLen * 0.28)}, ${fmt(oMid.x)} ${fmt(oMid.y)}`,
    `C ${fmt(oMid.x + fg.u.x * nailLen * 0.3)} ${fmt(oMid.y + fg.u.y * nailLen * 0.3)}, ${fmt(top.x + fg.outerN.x * nailHalfW * 0.62)} ${fmt(top.y + fg.outerN.y * nailHalfW * 0.62)}, ${fmt(top.x)} ${fmt(top.y)}`,
    `C ${fmt(top.x + fg.innerN.x * nailHalfW * 0.62)} ${fmt(top.y + fg.innerN.y * nailHalfW * 0.62)}, ${fmt(iMid.x + fg.u.x * nailLen * 0.3)} ${fmt(iMid.y + fg.u.y * nailLen * 0.3)}, ${fmt(iMid.x)} ${fmt(iMid.y)}`,
    `C ${fmt(iMid.x - fg.u.x * nailLen * 0.28)} ${fmt(iMid.y - fg.u.y * nailLen * 0.28)}, ${fmt(bottom.x + fg.innerN.x * nailHalfW * 0.78)} ${fmt(bottom.y + fg.innerN.y * nailHalfW * 0.78)}, ${fmt(bottom.x)} ${fmt(bottom.y)}`,
    'Z'
  ].join(' ')

  // Delicate curved lunula (pale half-moon near cuticle)
  const luL = add(sub(center, scale(fg.u, nailLen * 0.26)), scale(fg.outerN, nailHalfW * 0.56))
  const luR = add(sub(center, scale(fg.u, nailLen * 0.26)), scale(fg.innerN, nailHalfW * 0.56))
  const luMid = sub(center, scale(fg.u, nailLen * 0.14))
  const freeEdge = `M ${fmt(luL.x)} ${fmt(luL.y)} Q ${fmt(luMid.x)} ${fmt(luMid.y)}, ${fmt(luR.x)} ${fmt(luR.y)}`

  return { outline, freeEdge, active: fg.active, press: fg.press }
}

function buildCreaseArc(
  fg: FingerGeometry,
  t: number,
  halfWidthRatio: number,
  archPx: number,
  bendFactor = 0
): string {
  const c = add(add(fg.base, scale(fg.u, fg.len * t)), scale(fg.innerN, fg.len * bendFactor))
  const halfW = fg.pipHalf * halfWidthRatio
  const left = add(c, scale(fg.outerN, halfW))
  const right = add(c, scale(fg.innerN, halfW))
  const mid = add(c, scale(fg.u, archPx))
  return `M ${fmt(left.x)} ${fmt(left.y)} Q ${fmt(mid.x)} ${fmt(mid.y)}, ${fmt(right.x)} ${fmt(right.y)}`
}

interface ActiveFingerOverlay {
  id: HandFingerId
  contour: string
  fillPath: string
  nailOutline: string
  nailRim: string
  tip: Point
  tipHalf: number
  press: number
  intensity: number
  fillOpacity: number
}

interface HandRenderData {
  side: HandSide
  silhouette: string
  nails: NailLineArt[]
  creases: string[]
  softCreases: string[]
  knuckleTicks: string[]
  activeFingers: ActiveFingerOverlay[]
}

function buildHandRenderData(
  side: HandSide,
  geometry: KeyboardGeometry,
  rowStep: number,
  unit: number,
  wristBottom: number,
  anim: HandsAnimState
): HandRenderData | null {
  const mirror = side === 'left' ? 1 : -1
  const palm = anim.palms[side]
  const sideConfigs = FINGER_CONFIGS.filter((cfg) => cfg.side === side)

  const bySlot = {} as Record<MainFingerSlot | 'thumb', FingerGeometry>

  for (const cfg of sideConfigs) {
    const home = geometry.keys[cfg.homeCode]
    if (!home) return null

    const fState = anim.fingers[cfg.id]
    // Grounded tactile key depression
    const isThumb = cfg.slot === 'thumb'
    const tip: Point = {
      x: fState.x,
      y: fState.y + fState.press * rowStep * (isThumb ? 0.12 : 0.09)
    }

    const rest = restTipFor(cfg, geometry, rowStep, unit)
    const reachDx = tip.x - rest.x
    const reachDy = tip.y - rest.y

    // Anatomically grounded knuckle follow: when a finger reaches down (e.g. index -> M)
    // or up (e.g. index -> U/7), the knuckle glides smoothly with the reach so the finger
    // keeps natural human length and never kinks, squashes, or stretches like rubber.
    const followX = isThumb ? 0.12 : 0.22
    const followY = isThumb ? 0.12 : reachDy > 0 ? 0.42 : 0.26
    const base: Point = {
      x: home.x + cfg.mcpOffsetX * unit + palm.dx + reachDx * followX,
      y: home.y + cfg.mcpOffsetY * rowStep + palm.dy + reachDy * followY
    }

    const curlFactor = isThumb ? 0 : clamp(reachDy / Math.max(1, rowStep), 0, 1)

    bySlot[cfg.slot] = buildFingerGeometry(
      cfg,
      base,
      tip,
      unit,
      rowStep,
      fState.press,
      fState.active,
      curlFactor
    )
  }

  const pinky = bySlot.pinky
  const ring = bySlot.ring
  const middle = bySlot.middle
  const index = bySlot.index
  const thumb = bySlot.thumb

  const knuckleMidX = (pinky.base.x + index.base.x) * 0.5
  const palmWidth = Math.abs(index.innerBase.x - pinky.outerBase.x)

  // Natural ergonomic human wrist & forearm silhouette: strictly below thumb.innerBase (zero self-intersection)
  const wristY = Math.max(pinky.base.y + rowStep * 1.55, thumb.innerBase.y + rowStep * 0.56)
  const wristCenterX = knuckleMidX - mirror * unit * 0.24
  const forearmY = Math.max(wristBottom, wristY + rowStep * 0.95)
  const forearmCenterX = wristCenterX - mirror * unit * 0.14

  const wristOuter: Point = {
    x: wristCenterX - mirror * (palmWidth * 0.34),
    y: wristY
  }
  const wristInner: Point = {
    x: wristCenterX + mirror * (palmWidth * 0.34),
    y: wristY
  }
  const forearmOuter: Point = {
    x: forearmCenterX - mirror * (palmWidth * 0.37),
    y: forearmY
  }
  const forearmInner: Point = {
    x: forearmCenterX + mirror * (palmWidth * 0.36),
    y: forearmY
  }

  // Smooth outer forearm -> slender wrist -> gently rounded outer palm edge
  const outerWristC1: Point = {
    x: forearmOuter.x + mirror * unit * 0.03,
    y: (forearmY + wristY) * 0.5
  }
  const outerWristC2: Point = {
    x: wristOuter.x - mirror * unit * 0.02,
    y: wristY + rowStep * 0.22
  }
  const outerPalmC1: Point = {
    x: wristOuter.x - mirror * unit * 0.06,
    y: wristY - rowStep * 0.52
  }
  const outerPalmC2: Point = {
    x: pinky.outerBase.x - mirror * unit * 0.05,
    y: pinky.outerBase.y + rowStep * 0.68
  }

  // Smooth, strictly monotonic thumb-to-index web (purlicue)
  const purlicueC1: Point = {
    x: index.innerBase.x + mirror * unit * 0.06,
    y: (index.innerBase.y + thumb.outerBase.y) * 0.52
  }
  const purlicueC2: Point = {
    x: thumb.outerBase.x - mirror * unit * 0.14,
    y: thumb.outerBase.y - rowStep * 0.06
  }

  // Smooth, strictly monotonic fleshy thenar curve flowing cleanly down into inner wrist (zero loops/spikes)
  const thenarSpanY = Math.max(rowStep * 0.3, wristY - thumb.innerBase.y)
  const thenarC1: Point = {
    x: thumb.innerBase.x + mirror * unit * 0.04,
    y: thumb.innerBase.y + thenarSpanY * 0.42
  }
  const thenarC2: Point = {
    x: wristInner.x + mirror * unit * 0.16,
    y: wristY - thenarSpanY * 0.28
  }
  const innerWristC1: Point = {
    x: wristInner.x + mirror * unit * 0.02,
    y: wristY + rowStep * 0.24
  }
  const innerWristC2: Point = {
    x: forearmInner.x - mirror * unit * 0.03,
    y: (forearmY + wristY) * 0.5
  }

  const silhouette = [
    `M ${fmt(forearmOuter.x)} ${fmt(forearmOuter.y)}`,
    `C ${fmt(outerWristC1.x)} ${fmt(outerWristC1.y)}, ${fmt(outerWristC2.x)} ${fmt(outerWristC2.y)}, ${fmt(wristOuter.x)} ${fmt(wristOuter.y)}`,
    `C ${fmt(outerPalmC1.x)} ${fmt(outerPalmC1.y)}, ${fmt(outerPalmC2.x)} ${fmt(outerPalmC2.y)}, ${fmt(pinky.outerBase.x)} ${fmt(pinky.outerBase.y)}`,
    ...traceFingerContour(pinky),
    traceInterdigitalWeb(pinky, ring, unit),
    ...traceFingerContour(ring),
    traceInterdigitalWeb(ring, middle, unit),
    ...traceFingerContour(middle),
    traceInterdigitalWeb(middle, index, unit),
    ...traceFingerContour(index),
    `C ${fmt(purlicueC1.x)} ${fmt(purlicueC1.y)}, ${fmt(purlicueC2.x)} ${fmt(purlicueC2.y)}, ${fmt(thumb.outerBase.x)} ${fmt(thumb.outerBase.y)}`,
    ...traceFingerContour(thumb),
    `C ${fmt(thenarC1.x)} ${fmt(thenarC1.y)}, ${fmt(thenarC2.x)} ${fmt(thenarC2.y)}, ${fmt(wristInner.x)} ${fmt(wristInner.y)}`,
    `C ${fmt(innerWristC1.x)} ${fmt(innerWristC1.y)}, ${fmt(innerWristC2.x)} ${fmt(innerWristC2.y)}, ${fmt(forearmInner.x)} ${fmt(forearmInner.y)}`,
    `L ${fmt(forearmOuter.x)} ${fmt(forearmOuter.y)}`,
    'Z'
  ].join(' ')

  const allFingers = [pinky, ring, middle, index, thumb]
  const mainFingers = [pinky, ring, middle, index]
  const nails = allFingers.map((fg) => buildNailLineArt(fg, fg.slot === 'thumb'))

  // Ultra-subtle single primary joint hint (only drawn when finger isn't tightly foreshortened)
  const creases: string[] = []
  const softCreases: string[] = []

  for (const fg of allFingers) {
    const cfg = FINGER_BY_ID[fg.id]
    if (fg.slot === 'thumb') {
      creases.push(buildCreaseArc(fg, 0.46, 0.34, 0.4, cfg.naturalBend * 0.7))
    } else if (fg.len > rowStep * 0.92) {
      creases.push(buildCreaseArc(fg, 0.54, 0.36, 0.45, cfg.naturalBend * 0.85))
    }
  }

  // Minimalist dorsal knuckle & thenar web accents
  const knuckleTicks: string[] = []
  for (const fg of mainFingers) {
    const kCenter = sub(fg.base, scale(fg.u, unit * 0.14))
    const kL = add(kCenter, scale(fg.outerN, fg.baseHalf * 0.32))
    const kR = add(kCenter, scale(fg.innerN, fg.baseHalf * 0.32))
    const kMid = add(kCenter, scale(fg.u, 0.65))
    knuckleTicks.push(
      `M ${fmt(kL.x)} ${fmt(kL.y)} Q ${fmt(kMid.x)} ${fmt(kMid.y)}, ${fmt(kR.x)} ${fmt(kR.y)}`
    )
  }
  const purlicueMid: Point = {
    x:
      0.125 * index.innerBase.x +
      0.375 * purlicueC1.x +
      0.375 * purlicueC2.x +
      0.125 * thumb.outerBase.x,
    y:
      0.125 * index.innerBase.y +
      0.375 * purlicueC1.y +
      0.375 * purlicueC2.y +
      0.125 * thumb.outerBase.y
  }
  knuckleTicks.push(
    `M ${fmt(purlicueMid.x)} ${fmt(purlicueMid.y)} Q ${fmt(purlicueMid.x - mirror * unit * 0.14)} ${fmt(purlicueMid.y + unit * 0.14)}, ${fmt(purlicueMid.x - mirror * unit * 0.26)} ${fmt(purlicueMid.y + unit * 0.22)}`
  )

  // Warm amber-gold outline, delicate nail glow, and soft translucent interior fill for active/typing finger(s)
  const activeFingers: ActiveFingerOverlay[] = []
  allFingers.forEach((fg, idx) => {
    const intensity = clamp(fg.active * 0.78 + fg.press * 0.28, 0, 1)
    if (intensity > 0.06) {
      const contourParts = [
        `M ${fmt(fg.outerBase.x)} ${fmt(fg.outerBase.y)}`,
        ...traceFingerContour(fg)
      ]
      const contour = contourParts.join(' ')
      const baseDip = sub(lerpPoint(fg.innerBase, fg.outerBase, 0.5), scale(fg.u, unit * 0.1))
      const fillPath = `${contour} Q ${fmt(baseDip.x)} ${fmt(baseDip.y)}, ${fmt(fg.outerBase.x)} ${fmt(fg.outerBase.y)} Z`
      // Soft translucent amber-gold fill that deepens gently when the finger is actively pressing a key
      const fillOpacity = clamp(fg.active * 0.13 + fg.press * 0.17, 0, 0.28)
      activeFingers.push({
        id: fg.id,
        contour,
        fillPath,
        nailOutline: nails[idx].outline,
        nailRim: nails[idx].freeEdge,
        tip: fg.tip,
        tipHalf: fg.tipHalf,
        press: fg.press,
        intensity,
        fillOpacity
      })
    }
  })

  return {
    side,
    silhouette,
    nails,
    creases,
    softCreases,
    knuckleTicks,
    activeFingers
  }
}

function createInitialState(
  geometry: KeyboardGeometry,
  rowStep: number,
  unit: number,
  expectedCode?: string,
  expectedFinger?: string,
  shiftCode?: 'ShiftLeft' | 'ShiftRight'
): HandsAnimState {
  const fingers = {} as Record<HandFingerId, FingerAnimState>
  const expectedId = resolveExpectedFingerId(expectedFinger, expectedCode)
  const shiftFingerId: HandFingerId | undefined =
    shiftCode === 'ShiftLeft' ? 'l-pinky' : shiftCode === 'ShiftRight' ? 'r-pinky' : undefined

  const palmPull: Record<HandSide, { dx: number; dy: number; weight: number }> = {
    left: { dx: 0, dy: 0, weight: 0 },
    right: { dx: 0, dy: 0, weight: 0 }
  }

  // Keep resting fingers squarely on standard home row (A S D F / J K L ; / Space),
  // while smoothly reaching the assigned finger to the current target key (and Shift if needed).
  for (const cfg of FINGER_CONFIGS) {
    const rest = restTipFor(cfg, geometry, rowStep, unit)
    let pos = rest
    let active = 0

    if (shiftFingerId === cfg.id && shiftCode && geometry.keys[shiftCode]) {
      active = 0.86
      pos = keyTargetPoint(cfg, shiftCode, geometry, rowStep, unit)
      palmPull[cfg.side].dx += (pos.x - rest.x) * 0.55
      palmPull[cfg.side].dy += (pos.y - rest.y) * 0.55
      palmPull[cfg.side].weight += 0.55
    } else if (expectedId === cfg.id && expectedCode && geometry.keys[expectedCode]) {
      active = 0.88
      pos = keyTargetPoint(cfg, expectedCode, geometry, rowStep, unit)
      palmPull[cfg.side].dx += (pos.x - rest.x) * 0.72
      palmPull[cfg.side].dy += (pos.y - rest.y) * 0.72
      palmPull[cfg.side].weight += 0.72
    }

    fingers[cfg.id] = { x: pos.x, y: pos.y, press: 0, active }
  }

  return {
    fingers,
    palms: {
      left: {
        dx:
          palmPull.left.weight > 0
            ? clamp((palmPull.left.dx / palmPull.left.weight) * 0.24, -unit * 0.55, unit * 0.55)
            : 0,
        dy:
          palmPull.left.weight > 0
            ? clamp(
                (palmPull.left.dy / palmPull.left.weight) * 0.28,
                -rowStep * 0.6,
                rowStep * 0.34
              )
            : 0
      },
      right: {
        dx:
          palmPull.right.weight > 0
            ? clamp((palmPull.right.dx / palmPull.right.weight) * 0.24, -unit * 0.55, unit * 0.55)
            : 0,
        dy:
          palmPull.right.weight > 0
            ? clamp(
                (palmPull.right.dy / palmPull.right.weight) * 0.28,
                -rowStep * 0.6,
                rowStep * 0.34
              )
            : 0
      }
    }
  }
}

export default function KeyboardHandsOverlay({
  geometry,
  expectedCode,
  expectedFinger,
  shiftCode,
  typingActive = false,
  pressedCode,
  pressedCorrect = true,
  pressId
}: KeyboardHandsOverlayProps) {
  const shouldReduceMotion = useReducedMotion()
  const svgUid = useId().replace(/:/g, '')

  const space = geometry.keys.Space
  const keyF = geometry.keys.KeyF
  const keyJ = geometry.keys.KeyJ
  const rowStep = keyF && geometry.keys.KeyT ? Math.abs(keyF.y - geometry.keys.KeyT.y) : 0
  const unit = keyF?.width ?? 0
  const validGeometry = Boolean(space && keyF && keyJ && rowStep > 0 && unit > 0)

  const [heldShift, setHeldShift] = useState<'ShiftLeft' | 'ShiftRight' | null>(null)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
        setHeldShift(event.code)
      }
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
        setHeldShift((current) => (current === event.code ? null : current))
      }
    }
    const onBlur = () => setHeldShift(null)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [])

  // Per-finger independent strikes + adaptive typing tempo for blazing-speed typing
  const strikesRef = useRef<Partial<Record<HandFingerId, StrikeImpulse>>>({})
  const lastPressTimeRef = useRef<number>(0)
  const tempoMsRef = useRef<number>(180)
  const lastPressIdRef = useRef(pressId)

  if (pressId !== lastPressIdRef.current) {
    lastPressIdRef.current = pressId
    const now = performance.now()
    if (lastPressTimeRef.current > 0) {
      const gap = now - lastPressTimeRef.current
      if (gap > 15 && gap < 650) {
        tempoMsRef.current = tempoMsRef.current * 0.65 + gap * 0.35
      } else if (gap >= 650) {
        tempoMsRef.current = 180
      }
    }
    lastPressTimeRef.current = now

    if (pressedCode && pressedCode in CODE_TO_FINGER) {
      const fingerId = CODE_TO_FINGER[pressedCode]
      strikesRef.current[fingerId] = { code: pressedCode, at: now }
    }
  }

  const animRef = useRef<HandsAnimState | null>(null)
  const lastGeometryRef = useRef<KeyboardGeometry | null>(null)
  const [, setTick] = useState(0)

  if (validGeometry && (!animRef.current || lastGeometryRef.current !== geometry)) {
    animRef.current = createInitialState(
      geometry,
      rowStep,
      unit,
      expectedCode,
      expectedFinger,
      shiftCode
    )
    lastGeometryRef.current = geometry
  }

  const inputsRef = useRef({
    geometry,
    rowStep,
    unit,
    expectedCode,
    expectedFinger,
    shiftCode,
    heldShift,
    typingActive,
    shouldReduceMotion: Boolean(shouldReduceMotion)
  })
  inputsRef.current = {
    geometry,
    rowStep,
    unit,
    expectedCode,
    expectedFinger,
    shiftCode,
    heldShift,
    typingActive,
    shouldReduceMotion: Boolean(shouldReduceMotion)
  }

  useEffect(() => {
    if (!validGeometry) return
    let frameId = 0
    let lastTime = performance.now()

    const step = (now: number) => {
      const state = animRef.current
      if (!state) return

      const {
        geometry: geo,
        rowStep: rs,
        unit: u,
        expectedCode: expCode,
        expectedFinger: expFinger,
        shiftCode: reqShift,
        heldShift: physShift,
        typingActive: isTyping,
        shouldReduceMotion: reduced
      } = inputsRef.current

      const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000))
      lastTime = now

      // Speed factor: 0 at relaxed typing (~180ms/key), 1 at blazing speed (<=65ms/key, ~185 WPM)
      const speedFactor = clamp((180 - tempoMsRef.current) / 115, 0, 1)
      const strikeDuration = BASE_STRIKE_MS - speedFactor * (BASE_STRIKE_MS - MIN_STRIKE_MS)

      const expectedId = resolveExpectedFingerId(expFinger, expCode)
      const activeShiftCode = physShift ?? reqShift
      const shiftFingerId: HandFingerId | undefined =
        activeShiftCode === 'ShiftLeft'
          ? 'l-pinky'
          : activeShiftCode === 'ShiftRight'
            ? 'r-pinky'
            : undefined

      const rawTargets = {} as Record<
        HandFingerId,
        { x: number; y: number; press: number; active: number; reaching: boolean }
      >
      const palmPull: Record<HandSide, { dx: number; dy: number; weight: number }> = {
        left: { dx: 0, dy: 0, weight: 0 },
        right: { dx: 0, dy: 0, weight: 0 }
      }

      let anyStrikeActive = false

      for (const cfg of FINGER_CONFIGS) {
        const rest = restTipFor(cfg, geo, rs, u)
        let target = rest
        let press = 0
        let active = 0
        let pullWeight = 0
        let reaching = false

        const strike = strikesRef.current[cfg.id]
        const strikeAge = strike ? now - strike.at : Infinity
        const isStruck = Boolean(strike && strikeAge < strikeDuration)
        if (strike && !isStruck) {
          delete strikesRef.current[cfg.id]
        }

        const isExpected = expectedId === cfg.id && Boolean(expCode && geo.keys[expCode])
        const isShifting =
          shiftFingerId === cfg.id && Boolean(activeShiftCode && geo.keys[activeShiftCode])

        if (isStruck && strike) {
          anyStrikeActive = true
          const p = strikeAge / strikeDuration
          // Sharp keystroke depression peak at 30%, crisp lift-off by 100%
          const pressCurve = p < 0.3 ? p / 0.3 : Math.max(0, 1 - (p - 0.3) / 0.7)
          const strikePos = keyTargetPoint(cfg, strike.code, geo, rs, u)

          // If the same finger immediately needs another key, glide straight to the next key after the tap peak
          if (isExpected && expCode && expCode !== strike.code && p > 0.35) {
            const nextPos = keyTargetPoint(cfg, expCode, geo, rs, u)
            const blend = (p - 0.35) / 0.65
            target = lerpPoint(strikePos, nextPos, blend)
          } else {
            target = strikePos
          }
          press = pressCurve
          active = 1
          pullWeight = 0.9
          reaching = true
        } else if (isShifting && activeShiftCode) {
          target = keyTargetPoint(cfg, activeShiftCode, geo, rs, u)
          press = physShift === activeShiftCode ? 0.75 : isTyping ? 0.14 : 0
          active = 0.86
          pullWeight = 0.58
          reaching = true
        } else if (isExpected && expCode) {
          target = keyTargetPoint(cfg, expCode, geo, rs, u)
          press = 0
          active = 0.88
          pullWeight = 0.72
          reaching = true
        }

        rawTargets[cfg.id] = { x: target.x, y: target.y, press, active, reaching }

        if (pullWeight > 0) {
          palmPull[cfg.side].dx += (target.x - rest.x) * pullWeight
          palmPull[cfg.side].dy += (target.y - rest.y) * pullWeight
          palmPull[cfg.side].weight += pullWeight
        }
      }

      // Zero-overshoot exponential kinematics: ultra-clean, calm palm & razor-sharp fingers at any speed
      let needsMoreFrames = anyStrikeActive
      const palmRate = 18 + speedFactor * 12
      const fingerAttackRate = 32 + speedFactor * 24
      const fingerReturnRate = 20 + speedFactor * 16
      const pressAttackRate = 62
      const pressReleaseRate = 28 + speedFactor * 14
      const activeRate = 26 + speedFactor * 14

      const palmEase = reduced ? 1 : 1 - Math.exp(-palmRate * dt)
      const attackEase = reduced ? 1 : 1 - Math.exp(-fingerAttackRate * dt)
      const returnEase = reduced ? 1 : 1 - Math.exp(-fingerReturnRate * dt)
      const pAtkEase = reduced ? 1 : 1 - Math.exp(-pressAttackRate * dt)
      const pRelEase = reduced ? 1 : 1 - Math.exp(-pressReleaseRate * dt)
      const actEase = reduced ? 1 : 1 - Math.exp(-activeRate * dt)

      for (const side of ['left', 'right'] as HandSide[]) {
        const pull = palmPull[side]
        const targetPalmDx =
          pull.weight > 0 ? clamp((pull.dx / pull.weight) * 0.24, -u * 0.55, u * 0.55) : 0
        const targetPalmDy =
          pull.weight > 0 ? clamp((pull.dy / pull.weight) * 0.28, -rs * 0.6, rs * 0.34) : 0

        const pState = state.palms[side]
        pState.dx += (targetPalmDx - pState.dx) * palmEase
        pState.dy += (targetPalmDy - pState.dy) * palmEase

        if (Math.abs(targetPalmDx - pState.dx) > 0.1 || Math.abs(targetPalmDy - pState.dy) > 0.1) {
          needsMoreFrames = true
        }
      }

      for (const cfg of FINGER_CONFIGS) {
        const fState = state.fingers[cfg.id]
        const t = rawTargets[cfg.id]

        // Resting fingers stay squarely anchored on standard home-row letters (zero drift)
        const moveEase = t.reaching ? attackEase : returnEase
        fState.x += (t.x - fState.x) * moveEase
        fState.y += (t.y - fState.y) * moveEase

        const pEase = t.press > fState.press ? pAtkEase : pRelEase
        fState.press += (t.press - fState.press) * pEase
        fState.active += (t.active - fState.active) * actEase

        if (
          Math.abs(t.x - fState.x) > 0.1 ||
          Math.abs(t.y - fState.y) > 0.1 ||
          Math.abs(t.press - fState.press) > 0.012 ||
          Math.abs(t.active - fState.active) > 0.012
        ) {
          needsMoreFrames = true
        }
      }

      setTick((n) => (n + 1) & 0x3fffffff)

      if (needsMoreFrames && !reduced) {
        frameId = window.requestAnimationFrame(step)
      }
    }

    frameId = window.requestAnimationFrame(step)
    return () => {
      if (frameId) window.cancelAnimationFrame(frameId)
    }
  }, [
    validGeometry,
    geometry,
    expectedCode,
    expectedFinger,
    shiftCode,
    heldShift,
    typingActive,
    pressId,
    shouldReduceMotion
  ])

  if (!validGeometry || !animRef.current) return null

  // Generous lower extension so the full palm, tapered wrist, and start of forearm are clearly visible
  const extension = Math.round(rowStep * 1.85)
  const totalHeight = geometry.height + extension
  const wristBottom = totalHeight + Math.round(unit * 0.08)

  const leftHand = buildHandRenderData(
    'left',
    geometry,
    rowStep,
    unit,
    wristBottom,
    animRef.current
  )
  const rightHand = buildHandRenderData(
    'right',
    geometry,
    rowStep,
    unit,
    wristBottom,
    animRef.current
  )
  const hands = [leftHand, rightHand].filter((h): h is HandRenderData => h !== null)
  const pressedKey = pressedCode ? geometry.keys[pressedCode] : undefined

  const fadeStartRatio = clamp((geometry.height + rowStep * 0.88) / totalHeight, 0.72, 0.9)
  const fadeEndRatio = clamp(
    (geometry.height + rowStep * 1.78) / totalHeight,
    fadeStartRatio + 0.06,
    0.99
  )
  const strokeScale = clamp(unit / 36, 0.72, 1.25)

  return (
    <svg
      className="vk-hands"
      viewBox={`0 0 ${geometry.width} ${totalHeight}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      style={{ height: totalHeight }}
    >
      <defs>
        {/* Smooth wrist-bottom fade mask ending cleanly above footer controls */}
        <linearGradient id={`${svgUid}-fade-grad`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
          <stop
            offset={`${(fadeStartRatio * 100).toFixed(1)}%`}
            stopColor="#ffffff"
            stopOpacity="1"
          />
          <stop
            offset={`${(fadeEndRatio * 100).toFixed(1)}%`}
            stopColor="#ffffff"
            stopOpacity="0.06"
          />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>

        <mask id={`${svgUid}-wrist-mask`}>
          <rect
            x="0"
            y="0"
            width={geometry.width}
            height={totalHeight}
            fill={`url(#${svgUid}-fade-grad)`}
          />
        </mask>
      </defs>

      {/* Crisp tap pulse directly on the struck keycap */}
      {pressedKey && pressId > 0 && (
        <g
          key={pressId}
          transform={`translate(${fmt(pressedKey.x)} ${fmt(pressedKey.y)})`}
          className={`vk-press-target ${pressedCorrect ? 'vk-press-hit' : 'vk-press-miss'}`}
        >
          <circle r={Math.max(5.5, unit * 0.25)} />
        </g>
      )}

      <g className="vk-hands-layer" mask={`url(#${svgUid}-wrist-mask)`}>
        {hands.map((hand) => (
          <g key={hand.side} className={`vk-hand vk-hand-${hand.side}`}>
            {/* Zero-cost subtle ambient floating shadow on the keycaps beneath each hand */}
            <path
              d={hand.silhouette}
              transform="translate(0, 3.5)"
              fill="rgba(0, 0, 0, 0.14)"
              stroke="none"
            />

            {/* Soft frosted-glass translucent hand silhouette + single silky contour */}
            <path
              d={hand.silhouette}
              className="vk-hand-outline"
              style={{ fill: 'var(--c-hand-fill, rgba(226, 238, 248, 0.07))' }}
              strokeWidth={fmt(1.3 * strokeScale)}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Organic, delicately shaded human fingernails */}
            {hand.nails.map((nail, idx) => (
              <g key={`nl-${idx}`}>
                <path
                  d={nail.outline}
                  className="vk-hand-nail"
                  style={{ fill: 'var(--c-hand-nail-fill, rgba(242, 250, 255, 0.14))' }}
                  strokeWidth={fmt(0.82 * strokeScale)}
                  strokeOpacity="0.78"
                />
                <path
                  d={nail.freeEdge}
                  className="vk-hand-nail-rim"
                  strokeWidth={fmt(0.62 * strokeScale)}
                  strokeOpacity="0.38"
                />
              </g>
            ))}

            {/* Whisper-subtle primary joint hint only (clean, zero harsh internal bone lines) */}
            {hand.creases.map((d, idx) => (
              <path
                key={`cr-${idx}`}
                d={d}
                className="vk-hand-crease"
                strokeWidth={fmt(0.6 * strokeScale)}
                strokeOpacity="0.24"
              />
            ))}

            {/* Soft translucent accent fill, tactile pad contact glow, contour & nail on active finger */}
            {hand.activeFingers.map((af) => (
              <g key={`af-${af.id}`} className="vk-hand-active-finger">
                {af.press > 0.08 && (
                  <circle
                    cx={fmt(af.tip.x)}
                    cy={fmt(af.tip.y)}
                    r={fmt(af.tipHalf * (1.28 + af.press * 0.28))}
                    className="vk-hand-active-fill"
                    fillOpacity={(af.press * 0.28).toFixed(2)}
                  />
                )}
                <path
                  d={af.fillPath}
                  className="vk-hand-active-fill"
                  fillOpacity={(af.fillOpacity * 1.15).toFixed(2)}
                />
                <path
                  d={af.contour}
                  className="vk-hand-active-glow"
                  strokeWidth={fmt(2.8 * strokeScale)}
                  strokeOpacity={(af.intensity * 0.16).toFixed(2)}
                  strokeLinecap="round"
                />
                <path
                  d={af.contour}
                  className="vk-hand-active-outline"
                  strokeWidth={fmt(1.55 * strokeScale)}
                  strokeOpacity={(af.intensity * 0.92).toFixed(2)}
                  strokeLinecap="round"
                />
                <path
                  d={af.nailOutline}
                  className="vk-hand-active-nail"
                  strokeWidth={fmt(0.95 * strokeScale)}
                  strokeOpacity={(af.intensity * 0.88).toFixed(2)}
                />
              </g>
            ))}
          </g>
        ))}
      </g>
    </svg>
  )
}
