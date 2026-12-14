/**
 * Viper — 100% rebuilt botanical temple courtyard arcade snake.
 *
 * Features:
 * - Painterly sunlit jungle stone courtyard backdrop with crisp stone border walls.
 * - True continuous organic ribbon-polygon body (smooth tapered normal-extruded
 *   mesh with interlocking golden-jade dorsal scales — zero boxy tiles or bumpy circles).
 * - Expressive sculpted viper head with tracking golden slit-pupil eyes, animated
 *   jaw-lunge when striking prey, flickering forked crimson tongue, and tapered tail.
 * - Smooth analog steering with responsive 2-input turn buffer + Shift/Space Sprint Boost.
 * - Glowing ruby temple figs, timed Golden Starfruit relics (+45 & stamina refill),
 *   and rapid hunt-combo streaks.
 */

import { useCallback, useEffect, useRef } from 'react'
import { fitCanvasToContainer, useGameEngine } from '../../../engine'
import viperSanctuaryBg from '../../../assets/images/viper_sanctuary_bg_1797206758108.jpg'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

interface Pt {
  x: number
  y: number
}

interface Berry {
  x: number
  y: number
  pulse: number
}

interface Starfruit {
  x: number
  y: number
  ttl: number
  maxTtl: number
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
}

interface FloatText {
  x: number
  y: number
  text: string
  color: string
  life: number
}

interface ArenaBounds {
  left: number
  top: number
  right: number
  bottom: number
  width: number
  height: number
}

const SAMPLE_STEP = 3.2
const INITIAL_LENGTH = 118
const GROWTH_PER_BERRY = 26
const MAX_BODY_RADIUS = 10.5
const BERRY_RADIUS = 11.5
const STARFRUIT_RADIUS = 13.5

function getArenaBounds(w: number, h: number): ArenaBounds {
  const padX = Math.max(46, Math.round(w * 0.145))
  const padTop = Math.max(46, Math.round(h * 0.185))
  const padBottom = Math.max(38, Math.round(h * 0.14))
  return {
    left: padX,
    top: padTop,
    right: w - padX,
    bottom: h - padBottom,
    width: Math.max(220, w - padX * 2),
    height: Math.max(160, h - padTop - padBottom)
  }
}

function normalizeAngle(a: number): number {
  let r = a
  while (r > Math.PI) r -= Math.PI * 2
  while (r < -Math.PI) r += Math.PI * 2
  return r
}

export default function NeonSnakeGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('neon-snake')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bgImgRef = useRef<HTMLImageElement | null>(null)

  const spineRef = useRef<Pt[]>([])
  const targetLengthRef = useRef(INITIAL_LENGTH)
  const angleRef = useRef(0)
  const desiredAngleRef = useRef(0)
  const turnQueueRef = useRef<number[]>([])
  const boostHeldRef = useRef(false)
  const staminaRef = useRef(1)
  const invulnRef = useRef(0)
  const streakTimerRef = useRef(0)
  const fruitsEatenRef = useRef(0)
  const clockRef = useRef(0)

  const berryRef = useRef<Berry>({ x: 460, y: 260, pulse: 0 })
  const starfruitRef = useRef<Starfruit | null>(null)
  const particlesRef = useRef<Particle[]>([])
  const floatsRef = useRef<FloatText[]>([])

  // Track Shift / Space boost key state cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift' || e.code === 'Space') boostHeldRef.current = true
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift' || e.code === 'Space') boostHeldRef.current = false
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [])

  const spawnBurst = useCallback((x: number, y: number, colors: string[], count = 16) => {
    for (let i = 0; i < count; i += 1) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45
      const spd = 48 + Math.random() * 145
      const maxLife = 0.32 + Math.random() * 0.32
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: maxLife,
        maxLife,
        size: 2 + Math.random() * 3.2,
        color: colors[i % colors.length]
      })
    }
  }, [])

  const spawnFloat = useCallback((x: number, y: number, text: string, color: string) => {
    floatsRef.current.push({ x, y, text, color, life: 0.9 })
  }, [])

  const pickSafePoint = useCallback((bounds: ArenaBounds, margin = 34): Pt => {
    const spine = spineRef.current
    for (let attempt = 0; attempt < 36; attempt += 1) {
      const x = bounds.left + margin + Math.random() * Math.max(20, bounds.width - margin * 2)
      const y = bounds.top + margin + Math.random() * Math.max(20, bounds.height - margin * 2)
      let clear = true
      for (let i = 0; i < spine.length; i += 4) {
        const dx = spine[i].x - x
        const dy = spine[i].y - y
        if (dx * dx + dy * dy < 38 * 38) {
          clear = false
          break
        }
      }
      if (clear) return { x, y }
    }
    return {
      x: bounds.left + bounds.width * 0.72,
      y: bounds.top + bounds.height * 0.5
    }
  }, [])

  const initSnake = useCallback(
    (w: number, h: number) => {
      const bounds = getArenaBounds(w, h)
      const headX = bounds.left + bounds.width * 0.34
      const headY = bounds.top + bounds.height * 0.52
      const pts: Pt[] = []
      const count = Math.ceil(INITIAL_LENGTH / SAMPLE_STEP)
      for (let i = 0; i < count; i += 1) {
        pts.push({
          x: headX - i * SAMPLE_STEP,
          y: headY + Math.sin(i * 0.22) * 3.5
        })
      }
      spineRef.current = pts
      targetLengthRef.current = INITIAL_LENGTH
      angleRef.current = 0
      desiredAngleRef.current = 0
      turnQueueRef.current = []
      staminaRef.current = 1
      invulnRef.current = 0
      streakTimerRef.current = 0
      fruitsEatenRef.current = 0
      starfruitRef.current = null
      particlesRef.current = []
      floatsRef.current = []
      const b = pickSafePoint(bounds, 42)
      berryRef.current = { x: Math.max(b.x, bounds.left + bounds.width * 0.58), y: b.y, pulse: 0 }
    },
    [pickSafePoint]
  )

  const queueCardinalDirection = useCallback((targetAngle: number) => {
    const queue = turnQueueRef.current
    const lastPlanned = queue.length > 0 ? queue[queue.length - 1] : desiredAngleRef.current
    const diff = Math.abs(normalizeAngle(targetAngle - lastPlanned))
    // Ignore exact same direction or instant 180-degree self-reversal
    if (diff < 0.2 || Math.abs(diff - Math.PI) < 0.25) return
    if (queue.length < 2) {
      queue.push(targetAngle)
    } else {
      queue[1] = targetAngle
    }
  }, [])

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const bounds = getArenaBounds(width, height)
    const t = clockRef.current
    const spine = spineRef.current
    const berry = berryRef.current
    const star = starfruitRef.current

    ctx.clearRect(0, 0, width, height)

    // 1. Painterly Sunlit Temple Courtyard Backdrop (cover-fit)
    const bgImg = bgImgRef.current
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const scale = Math.max(width / bgImg.naturalWidth, height / bgImg.naturalHeight)
      const dw = bgImg.naturalWidth * scale
      const dh = bgImg.naturalHeight * scale
      ctx.drawImage(bgImg, (width - dw) / 2, (height - dh) / 2, dw, dh)
    } else {
      ctx.fillStyle = '#141a18'
      ctx.fillRect(0, 0, width, height)
    }

    // 2. Crisp Playable Slate Courtyard Surface + Carved Rim
    ctx.save()
    ctx.fillStyle = 'rgba(13, 18, 22, 0.72)'
    ctx.beginPath()
    ctx.roundRect(bounds.left, bounds.top, bounds.width, bounds.height, 8)
    ctx.fill()

    // Subtle inlaid temple stone tile lines inside floor
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)'
    ctx.lineWidth = 1
    const tile = 44
    ctx.beginPath()
    for (let x = bounds.left + tile; x < bounds.right; x += tile) {
      ctx.moveTo(x, bounds.top)
      ctx.lineTo(x, bounds.bottom)
    }
    for (let y = bounds.top + tile; y < bounds.bottom; y += tile) {
      ctx.moveTo(bounds.left, y)
      ctx.lineTo(bounds.right, y)
    }
    ctx.stroke()

    // Subtle warm sunlit corner vignette on stone floor
    const sunDapple = ctx.createRadialGradient(
      bounds.left + 32,
      bounds.top + 24,
      10,
      bounds.left + 60,
      bounds.top + 48,
      bounds.width * 0.42
    )
    sunDapple.addColorStop(0, 'rgba(253, 224, 71, 0.10)')
    sunDapple.addColorStop(1, 'transparent')
    ctx.fillStyle = sunDapple
    ctx.fillRect(bounds.left, bounds.top, bounds.width, bounds.height)

    // Wall proximity warning highlight
    const head = spine[0]
    let wallDanger = 0
    if (head) {
      const minWallDist = Math.min(
        head.x - bounds.left,
        bounds.right - head.x,
        head.y - bounds.top,
        bounds.bottom - head.y
      )
      wallDanger = Math.max(0, 1 - minWallDist / 44)
    }

    ctx.strokeStyle =
      wallDanger > 0.05
        ? `rgba(248, 113, 113, ${0.35 + wallDanger * 0.55})`
        : 'rgba(217, 179, 108, 0.42)'
    ctx.lineWidth = wallDanger > 0.05 ? 2.4 : 1.6
    ctx.beginPath()
    ctx.roundRect(bounds.left, bounds.top, bounds.width, bounds.height, 8)
    ctx.stroke()
    ctx.restore()

    // 3. Ruby Temple Berry (main collectible)
    const bp = Math.sin(t * 5.2) * 1.4
    const bx = berry.x
    const by = berry.y

    // Warm ruby ground aura + contact shadow
    const berryAura = ctx.createRadialGradient(bx, by, 2, bx, by, 26 + bp * 2)
    berryAura.addColorStop(0, 'rgba(244, 63, 94, 0.38)')
    berryAura.addColorStop(1, 'transparent')
    ctx.fillStyle = berryAura
    ctx.beginPath()
    ctx.arc(bx, by, 26 + bp * 2, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)'
    ctx.beginPath()
    ctx.ellipse(bx, by + BERRY_RADIUS - 1, BERRY_RADIUS * 0.85, 4.2, 0, 0, Math.PI * 2)
    ctx.fill()

    // Glossy 3D ruby berry body
    const bGrad = ctx.createRadialGradient(bx - 3.5, by - 4, 1.5, bx, by, BERRY_RADIUS + bp * 0.35)
    bGrad.addColorStop(0, '#fda4af')
    bGrad.addColorStop(0.35, '#f43f5e')
    bGrad.addColorStop(0.85, '#be123c')
    bGrad.addColorStop(1, '#4c0519')
    ctx.fillStyle = bGrad
    ctx.beginPath()
    ctx.arc(bx, by, BERRY_RADIUS + bp * 0.35, 0, Math.PI * 2)
    ctx.fill()

    // Stem + emerald leaf
    ctx.strokeStyle = '#78350f'
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(bx, by - BERRY_RADIUS + 1)
    ctx.quadraticCurveTo(bx + 2, by - BERRY_RADIUS - 6, bx + 5, by - BERRY_RADIUS - 7)
    ctx.stroke()

    ctx.fillStyle = '#34d399'
    ctx.beginPath()
    ctx.ellipse(bx + 6, by - BERRY_RADIUS - 3, 5.2, 2.6, -0.45, 0, Math.PI * 2)
    ctx.fill()

    // Specular gleam
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)'
    ctx.beginPath()
    ctx.ellipse(bx - 4, by - 4.2, 3.2, 1.8, -0.6, 0, Math.PI * 2)
    ctx.fill()

    // 4. Timed Golden Starfruit Relic (bonus +45 + stamina refill)
    if (star) {
      const frac = Math.max(0, star.ttl / star.maxTtl)
      const sp = Math.sin(t * 7.5) * 1.6

      // Golden glow
      const sAura = ctx.createRadialGradient(star.x, star.y, 2, star.x, star.y, 32)
      sAura.addColorStop(0, 'rgba(250, 204, 21, 0.45)')
      sAura.addColorStop(1, 'transparent')
      ctx.fillStyle = sAura
      ctx.beginPath()
      ctx.arc(star.x, star.y, 32, 0, Math.PI * 2)
      ctx.fill()

      // Countdown radial ring
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)'
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.arc(star.x, star.y, STARFRUIT_RADIUS + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac)
      ctx.stroke()

      // 5-point faceted starfruit silhouette
      ctx.save()
      ctx.translate(star.x, star.y)
      ctx.rotate(t * 1.4)
      const sGrad = ctx.createRadialGradient(-2, -2, 1, 0, 0, STARFRUIT_RADIUS)
      sGrad.addColorStop(0, '#fef9c3')
      sGrad.addColorStop(0.5, '#facc15')
      sGrad.addColorStop(1, '#b45309')
      ctx.fillStyle = sGrad
      ctx.beginPath()
      for (let i = 0; i < 10; i += 1) {
        const rad = i % 2 === 0 ? STARFRUIT_RADIUS + sp * 0.4 : STARFRUIT_RADIUS * 0.48
        const a = (i * Math.PI) / 5
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad)
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad)
      }
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }

    // 5. Organic Continuous Ribbon-Polygon Viper Body
    const blinkOff = invulnRef.current > 0 && Math.floor(t * 16) % 2 === 0
    if (spine.length >= 2 && !blinkOff) {
      const n = spine.length
      const leftPts: Pt[] = []
      const rightPts: Pt[] = []
      const normals: Pt[] = []
      const radii: number[] = []
      const boostActive = boostHeldRef.current && staminaRef.current > 0.05

      for (let i = 0; i < n; i += 1) {
        const prev = spine[Math.max(0, i - 1)]
        const next = spine[Math.min(n - 1, i + 1)]
        let tx = prev.x - next.x
        let ty = prev.y - next.y
        const len = Math.hypot(tx, ty) || 1
        tx /= len
        ty /= len
        const nx = -ty
        const ny = tx

        // Realistic serpentine taper: sleek neck, muscular mid-body, whip tail
        const u = i / (n - 1)
        let taper = 1
        if (u < 0.08) {
          taper = 0.76 + (u / 0.08) * 0.24
        } else if (u > 0.58) {
          const tailU = (u - 0.58) / 0.42
          taper = Math.max(0.14, 1 - tailU * tailU * 0.86)
        }
        const r = MAX_BODY_RADIUS * taper
        // Subtle lateral muscular undulation along body (stronger toward tail)
        const wave = Math.sin(u * 14 - t * (boostActive ? 14 : 9)) * (u * 2.4)
        const cx = spine[i].x + nx * wave
        const cy = spine[i].y + ny * wave

        leftPts.push({ x: cx + nx * r, y: cy + ny * r })
        rightPts.push({ x: cx - nx * r, y: cy - ny * r })
        normals.push({ x: nx, y: ny })
        radii.push(r)
      }

      // 5a. Grounded Cast Shadow
      ctx.save()
      ctx.translate(2, 5)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)'
      ctx.beginPath()
      ctx.moveTo(leftPts[0].x, leftPts[0].y)
      for (let i = 1; i < n; i += 1) ctx.lineTo(leftPts[i].x, leftPts[i].y)
      for (let i = n - 1; i >= 0; i -= 1) ctx.lineTo(rightPts[i].x, rightPts[i].y)
      ctx.closePath()
      ctx.fill()
      ctx.restore()

      // 5b. Outer Dark Jungle-Jade Body Silhouette
      const bodyGrad = ctx.createLinearGradient(
        spine[0].x,
        spine[0].y,
        spine[n - 1].x,
        spine[n - 1].y
      )
      bodyGrad.addColorStop(0, boostActive ? '#34d399' : '#10b981')
      bodyGrad.addColorStop(0.55, '#059669')
      bodyGrad.addColorStop(1, '#065f46')

      ctx.fillStyle = bodyGrad
      ctx.strokeStyle = '#022c22'
      ctx.lineWidth = 2.2
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(leftPts[0].x, leftPts[0].y)
      for (let i = 1; i < n; i += 1) ctx.lineTo(leftPts[i].x, leftPts[i].y)
      for (let i = n - 1; i >= 0; i -= 1) ctx.lineTo(rightPts[i].x, rightPts[i].y)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // 5c. Inner Luminous Belly/Dorsal Ridge Band
      ctx.fillStyle = boostActive ? 'rgba(254, 240, 138, 0.28)' : 'rgba(167, 243, 208, 0.22)'
      ctx.beginPath()
      for (let i = 0; i < n; i += 1) {
        const cx = (leftPts[i].x + rightPts[i].x) * 0.5 + normals[i].x * radii[i] * 0.42
        const cy = (leftPts[i].y + rightPts[i].y) * 0.5 + normals[i].y * radii[i] * 0.42
        if (i === 0) ctx.moveTo(cx, cy)
        else ctx.lineTo(cx, cy)
      }
      for (let i = n - 1; i >= 0; i -= 1) {
        const cx = (leftPts[i].x + rightPts[i].x) * 0.5 - normals[i].x * radii[i] * 0.42
        const cy = (leftPts[i].y + rightPts[i].y) * 0.5 - normals[i].y * radii[i] * 0.42
        ctx.lineTo(cx, cy)
      }
      ctx.closePath()
      ctx.fill()

      // 5d. Interlocking Golden-Emerald Chevron Dorsal Scales
      for (let i = 4; i < n - 5; i += 5) {
        const cx = (leftPts[i].x + rightPts[i].x) * 0.5
        const cy = (leftPts[i].y + rightPts[i].y) * 0.5
        const prev = spine[i - 1]
        const next = spine[i + 1]
        const segAngle = Math.atan2(prev.y - next.y, prev.x - next.x)
        const r = radii[i]

        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate(segAngle)
        ctx.fillStyle = '#064e3b'
        ctx.beginPath()
        ctx.moveTo(r * 0.62, 0)
        ctx.lineTo(-r * 0.15, -r * 0.55)
        ctx.lineTo(-r * 0.62, 0)
        ctx.lineTo(-r * 0.15, r * 0.55)
        ctx.closePath()
        ctx.fill()

        ctx.fillStyle = boostActive ? '#fde047' : '#a7f3d0'
        ctx.globalAlpha = 0.72
        ctx.beginPath()
        ctx.moveTo(r * 0.34, 0)
        ctx.lineTo(-r * 0.12, -r * 0.24)
        ctx.lineTo(-r * 0.32, 0)
        ctx.lineTo(-r * 0.12, r * 0.24)
        ctx.closePath()
        ctx.fill()
        ctx.globalAlpha = 1
        ctx.restore()
      }

      // 5e. Sculpted Articulated Viper Head
      const hx = spine[0].x
      const hy = spine[0].y
      const headAng = angleRef.current
      const distToBerry = Math.hypot(berry.x - hx, berry.y - hy)
      const distToStar = star ? Math.hypot(star.x - hx, star.y - hy) : 999
      const nearestPrey = distToStar < distToBerry && star ? star : berry
      const preyDist = Math.min(distToBerry, distToStar)
      const lungeOpen = Math.max(0, 1 - preyDist / 68)

      ctx.save()
      ctx.translate(hx, hy)
      ctx.rotate(headAng)

      // Flickering forked crimson tongue
      const tonguePulse = Math.sin(t * 11)
      if (tonguePulse > -0.15 || lungeOpen > 0.2) {
        const ext = 14 + Math.max(0, tonguePulse) * 8 + lungeOpen * 5
        ctx.strokeStyle = '#fb7185'
        ctx.lineWidth = 1.8
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(12, 0)
        ctx.lineTo(ext, 0)
        ctx.moveTo(ext, 0)
        ctx.lineTo(ext + 5.5, -3.5)
        ctx.moveTo(ext, 0)
        ctx.lineTo(ext + 5.5, 3.5)
        ctx.stroke()
      }

      // Animated white fangs peeking when lunging close to prey
      if (lungeOpen > 0.22) {
        ctx.fillStyle = '#fefce8'
        ctx.beginPath()
        ctx.moveTo(11, -4.5)
        ctx.lineTo(15 + lungeOpen * 4, -2.5)
        ctx.lineTo(11, -1.6)
        ctx.closePath()
        ctx.fill()
        ctx.beginPath()
        ctx.moveTo(11, 4.5)
        ctx.lineTo(15 + lungeOpen * 4, 2.5)
        ctx.lineTo(11, 1.6)
        ctx.closePath()
        ctx.fill()
      }

      // Head shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'
      ctx.beginPath()
      ctx.moveTo(18, 3)
      ctx.bezierCurveTo(13, -8, 1, -13, -9, -8)
      ctx.quadraticCurveTo(-14, 3, -9, 13)
      ctx.bezierCurveTo(1, 16, 13, 12, 18, 3)
      ctx.closePath()
      ctx.fill()

      // Sculpted Viper Diamond Cranium
      const headGrad = ctx.createLinearGradient(-10, -10, 16, 10)
      headGrad.addColorStop(0, '#047857')
      headGrad.addColorStop(0.55, boostActive ? '#34d399' : '#10b981')
      headGrad.addColorStop(1, '#065f46')
      ctx.fillStyle = headGrad
      ctx.strokeStyle = '#022c22'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(17, 0)
      ctx.bezierCurveTo(12, -10, 1, -13.5, -8.5, -9.5)
      ctx.quadraticCurveTo(-13.5, 0, -8.5, 9.5)
      ctx.bezierCurveTo(1, 13.5, 12, 10, 17, 0)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Crown crest plate
      ctx.fillStyle = '#064e3b'
      ctx.beginPath()
      ctx.moveTo(5, 0)
      ctx.lineTo(-2.5, -5)
      ctx.lineTo(-9, 0)
      ctx.lineTo(-2.5, 5)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#fde047'
      ctx.globalAlpha = 0.78
      ctx.beginPath()
      ctx.moveTo(2, 0)
      ctx.lineTo(-2.5, -2.4)
      ctx.lineTo(-5.5, 0)
      ctx.lineTo(-2.5, 2.4)
      ctx.closePath()
      ctx.fill()
      ctx.globalAlpha = 1

      // Nostril pits
      ctx.fillStyle = '#022c22'
      ctx.beginPath()
      ctx.arc(12.2, -2.6, 1.1, 0, Math.PI * 2)
      ctx.arc(12.2, 2.6, 1.1, 0, Math.PI * 2)
      ctx.fill()

      // Prey-tracking golden slit eyes
      const relPreyAng = normalizeAngle(
        Math.atan2(nearestPrey.y - hy, nearestPrey.x - hx) - headAng
      )
      const pupilShift = Math.max(-1.1, Math.min(1.1, relPreyAng * 1.4))

      for (const side of [-1, 1]) {
        const ey = side * 6.2
        ctx.fillStyle = '#facc15'
        ctx.strokeStyle = '#022c22'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.ellipse(4.5, ey, 3.6, 2.5, side * 0.22, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()

        // Vertical reptilian slit pupil
        ctx.fillStyle = '#09090b'
        ctx.beginPath()
        ctx.ellipse(5.1, ey + pupilShift * 0.45, 0.95, 2.1, 0, 0, Math.PI * 2)
        ctx.fill()

        // Tiny catchlight
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc(3.6, ey - 0.8, 0.8, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.restore()
    }

    // 6. Particles & Floating Score Popups
    for (const p of particlesRef.current) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife)
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    for (const f of floatsRef.current) {
      ctx.globalAlpha = Math.min(1, f.life * 1.4)
      ctx.font = '700 12px "JetBrains Mono Variable", monospace'
      ctx.textAlign = 'center'
      ctx.fillStyle = f.color
      ctx.fillText(f.text, f.x, f.y)
    }
    ctx.globalAlpha = 1

    // 7. Subtle Minimal In-Arena Telemetry (Stamina Bar + Hunt Streak)
    const barW = 74
    const barX = bounds.left + 12
    const barY = bounds.top + 12
    ctx.fillStyle = 'rgba(9, 13, 22, 0.62)'
    ctx.beginPath()
    ctx.roundRect(barX, barY, barW, 6, 3)
    ctx.fill()
    ctx.fillStyle = staminaRef.current > 0.25 ? '#34d399' : '#f59e0b'
    ctx.beginPath()
    ctx.roundRect(barX, barY, barW * staminaRef.current, 6, 3)
    ctx.fill()

    ctx.font = '600 9px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'left'
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)'
    ctx.fillText('BOOST (SHIFT)', barX, barY + 17)

    if (streakTimerRef.current > 0) {
      const sFrac = Math.min(1, streakTimerRef.current / 4.5)
      const sx = bounds.right - 88
      ctx.fillStyle = 'rgba(9, 13, 22, 0.62)'
      ctx.beginPath()
      ctx.roundRect(sx, barY, 76, 6, 3)
      ctx.fill()
      ctx.fillStyle = '#facc15'
      ctx.beginPath()
      ctx.roundRect(sx, barY, 76 * sFrac, 6, 3)
      ctx.fill()
      ctx.textAlign = 'right'
      ctx.fillStyle = '#fde047'
      ctx.fillText('HUNT STREAK', bounds.right - 12, barY + 17)
    }
  }, [])

  // Preload sanctuary courtyard backdrop and repaint once ready
  useEffect(() => {
    const img = new Image()
    img.onload = () => drawFrame()
    img.src = viperSanctuaryBg
    bgImgRef.current = img
  }, [drawFrame])

  const engine = useGameEngine({
    gameId: 'neon-snake',
    initialLives: 3,
    onReset: () => {
      const rect = canvasRef.current?.getBoundingClientRect()
      initSnake(rect?.width ?? 900, rect?.height ?? 520)
      drawFrame()
    },
    onStart: () => {
      const rect = canvasRef.current?.getBoundingClientRect()
      if (spineRef.current.length < 2) {
        initSnake(rect?.width ?? 900, rect?.height ?? 520)
      }
    },
    onTick: (dt, actions) => {
      clockRef.current += dt
      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 900
      const height = rect?.height ?? 520
      const bounds = getArenaBounds(width, height)

      if (spineRef.current.length < 2) {
        initSnake(width, height)
      }

      invulnRef.current = Math.max(0, invulnRef.current - dt)
      streakTimerRef.current = Math.max(0, streakTimerRef.current - dt)

      // Consume queued turn smoothly once current angle is close enough
      const queue = turnQueueRef.current
      if (
        queue.length > 0 &&
        Math.abs(normalizeAngle(desiredAngleRef.current - angleRef.current)) < 0.28
      ) {
        desiredAngleRef.current = queue.shift()!
      }

      // Smooth rapid steering interpolation so turns look organic yet feel razor-sharp
      const angDelta = normalizeAngle(desiredAngleRef.current - angleRef.current)
      const maxTurn = 19 * dt
      if (Math.abs(angDelta) <= maxTurn) {
        angleRef.current = desiredAngleRef.current
      } else {
        angleRef.current = normalizeAngle(angleRef.current + Math.sign(angDelta) * maxTurn)
      }

      // Sprint boost stamina
      const boosting = boostHeldRef.current && staminaRef.current > 0.04
      if (boosting) {
        staminaRef.current = Math.max(0, staminaRef.current - dt * 0.44)
      } else {
        staminaRef.current = Math.min(1, staminaRef.current + dt * 0.24)
      }

      const level = actions.getMetrics().level
      const baseSpeed = 168 + Math.min(130, (level - 1) * 14)
      const speed = baseSpeed * (boosting ? 1.52 : 1)

      // Advance spine head and resample smoothly
      const spine = spineRef.current
      let distToMove = speed * dt
      let curHead = spine[0]
      while (distToMove > 0) {
        const step = Math.min(SAMPLE_STEP, distToMove)
        const nx = curHead.x + Math.cos(angleRef.current) * step
        const ny = curHead.y + Math.sin(angleRef.current) * step
        curHead = { x: nx, y: ny }
        spine.unshift(curHead)
        distToMove -= step
      }

      // Trim tail to match targetLength
      const maxPoints = Math.max(24, Math.ceil(targetLengthRef.current / SAMPLE_STEP))
      if (spine.length > maxPoints) {
        spine.length = maxPoints
      }

      // Boost scale-wind particles
      if (boosting && Math.random() < 0.45 && spine.length > 6) {
        const mid = spine[Math.floor(Math.random() * Math.min(18, spine.length))]
        particlesRef.current.push({
          x: mid.x,
          y: mid.y,
          vx: (Math.random() - 0.5) * 35,
          vy: (Math.random() - 0.5) * 35,
          life: 0.24,
          maxLife: 0.24,
          size: 2.2,
          color: '#fde047'
        })
      }

      // Wall & Self Collision checks
      const head = spine[0]
      const hitWall =
        head.x < bounds.left + 10 ||
        head.x > bounds.right - 10 ||
        head.y < bounds.top + 10 ||
        head.y > bounds.bottom - 10

      let hitSelf = false
      if (invulnRef.current <= 0 && spine.length > 26) {
        for (let i = 22; i < spine.length - 4; i += 2) {
          const dx = head.x - spine[i].x
          const dy = head.y - spine[i].y
          if (dx * dx + dy * dy < 12 * 12) {
            hitSelf = true
            break
          }
        }
      }

      if ((hitWall || hitSelf) && invulnRef.current <= 0) {
        invulnRef.current = 1.45
        streakTimerRef.current = 0
        spawnBurst(head.x, head.y, ['#fb7185', '#f97316', '#fde047'], 20)
        actions.loseLife(1)

        // Safely redirect head inward away from wall/coil so remaining lives play smoothly
        const cx = bounds.left + bounds.width * 0.5
        const cy = bounds.top + bounds.height * 0.5
        const safeAngle = Math.atan2(cy - head.y, cx - head.x)
        // Snap redirect angle to nearest cardinal direction toward arena center
        const cardinals = [0, Math.PI / 2, Math.PI, -Math.PI / 2]
        let bestCard = 0
        let bestDiff = 99
        for (const c of cardinals) {
          const d = Math.abs(normalizeAngle(safeAngle - c))
          if (d < bestDiff) {
            bestDiff = d
            bestCard = c
          }
        }
        angleRef.current = bestCard
        desiredAngleRef.current = bestCard
        turnQueueRef.current = []

        if (hitWall) {
          const clampedX = Math.max(bounds.left + 20, Math.min(bounds.right - 20, head.x))
          const clampedY = Math.max(bounds.top + 20, Math.min(bounds.bottom - 20, head.y))
          spine[0] = { x: clampedX, y: clampedY }
        }
      } else if (hitWall && invulnRef.current > 0) {
        // Keep safely clamped while invulnerable
        spine[0] = {
          x: Math.max(bounds.left + 12, Math.min(bounds.right - 12, head.x)),
          y: Math.max(bounds.top + 12, Math.min(bounds.bottom - 12, head.y))
        }
      }

      // Berry Pickup Check
      const berry = berryRef.current
      if (Math.hypot(head.x - berry.x, head.y - berry.y) < BERRY_RADIUS + MAX_BODY_RADIUS + 4) {
        fruitsEatenRef.current += 1
        targetLengthRef.current = Math.min(920, targetLengthRef.current + GROWTH_PER_BERRY)
        const bonusPts = boosting ? 24 : 16
        streakTimerRef.current = 4.5
        staminaRef.current = Math.min(1, staminaRef.current + 0.22)
        spawnBurst(berry.x, berry.y, ['#f43f5e', '#fda4af', '#34d399'], 18)
        spawnFloat(
          berry.x,
          berry.y - 10,
          boosting ? `+${bonusPts} BOOST` : `+${bonusPts}`,
          boosting ? '#fde047' : '#fda4af'
        )
        actions.registerHit()
        actions.completeWord('berry', bonusPts)

        const nextPos = pickSafePoint(bounds, 36)
        berryRef.current = { x: nextPos.x, y: nextPos.y, pulse: 0 }

        // Spawn a Golden Starfruit every 4th berry
        if (!starfruitRef.current && fruitsEatenRef.current % 4 === 0) {
          const sPos = pickSafePoint(bounds, 44)
          starfruitRef.current = { x: sPos.x, y: sPos.y, ttl: 7.5, maxTtl: 7.5 }
        }
      }

      // Golden Starfruit Update & Pickup
      if (starfruitRef.current) {
        starfruitRef.current.ttl -= dt
        const sf = starfruitRef.current
        if (Math.hypot(head.x - sf.x, head.y - sf.y) < STARFRUIT_RADIUS + MAX_BODY_RADIUS + 5) {
          targetLengthRef.current = Math.min(920, targetLengthRef.current + GROWTH_PER_BERRY * 1.4)
          staminaRef.current = 1
          streakTimerRef.current = 4.5
          spawnBurst(sf.x, sf.y, ['#fde047', '#f59e0b', '#ffffff'], 24)
          spawnFloat(sf.x, sf.y - 12, '+45 STARFRUIT', '#fde047')
          actions.registerHit()
          actions.completeWord('starfruit', 45)
          starfruitRef.current = null
        } else if (sf.ttl <= 0) {
          starfruitRef.current = null
        }
      }

      // Particle & Floating Text Physics
      particlesRef.current = particlesRef.current
        .map((p) => ({
          ...p,
          x: p.x + p.vx * dt,
          y: p.y + p.vy * dt,
          vx: p.vx * 0.94,
          vy: p.vy * 0.94,
          life: p.life - dt
        }))
        .filter((p) => p.life > 0)

      floatsRef.current = floatsRef.current
        .map((f) => ({ ...f, y: f.y - 26 * dt, life: f.life - dt }))
        .filter((f) => f.life > 0)

      drawFrame()
    },
    onKey: (char) => {
      if (char === 'w') queueCardinalDirection(-Math.PI / 2)
      else if (char === 's') queueCardinalDirection(Math.PI / 2)
      else if (char === 'a') queueCardinalDirection(Math.PI)
      else if (char === 'd') queueCardinalDirection(0)
    },
    onSpecialKey: (key) => {
      if (key === 'ArrowUp') queueCardinalDirection(-Math.PI / 2)
      else if (key === 'ArrowDown') queueCardinalDirection(Math.PI / 2)
      else if (key === 'ArrowLeft') queueCardinalDirection(Math.PI)
      else if (key === 'ArrowRight') queueCardinalDirection(0)
    }
  })

  useEffect(() => {
    if (engine.status !== 'playing') drawFrame()
  })

  useEffect(() => {
    const onResize = () => drawFrame()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [drawFrame])

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Arrows / WASD steer · Hold Shift to Sprint Boost"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
