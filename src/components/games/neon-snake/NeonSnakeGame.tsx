/**
 * Viper — Full-bleed Canvas 2D organic slithering snake game.
 * Features a 2-step turn input queue for zero dropped turns, smooth spline-
 * interpolated tapered body with 3D cylindrical shading, emerald/gold dorsal
 * diamond scales, sculpted viper head whose slit amber eyes track the apple,
 * flicking forked crimson tongue, shaded 3D apples, and golden bonus orbs.
 */

import { useCallback, useRef } from 'react'
import {
  fitCanvasToContainer,
  readCanvasPalette,
  useGameEngine,
  type GameEngineActions
} from '../../../engine'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

interface Cell {
  x: number
  y: number
}

interface EatSpark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  size: number
  color: string
}

const CELL_TARGET = 28

export default function NeonSnakeGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('neon-snake')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gridRef = useRef({ cols: 30, rows: 18, cell: 28 })
  const snakeRef = useRef<Cell[]>([])
  const prevSnakeRef = useRef<Cell[]>([])
  const dirRef = useRef<Cell>({ x: 1, y: 0 })
  const dirQueueRef = useRef<Cell[]>([])
  const foodRef = useRef<Cell>({ x: 18, y: 9 })
  const bonusRef = useRef<{ x: number; y: number; life: number } | null>(null)
  const sparksRef = useRef<EatSpark[]>([])
  const eatPulseRef = useRef(0)
  const stepAccRef = useRef(0)
  const stepIntervalRef = useRef(0.118)
  const clockRef = useRef(0)

  const syncGrid = useCallback(() => {
    const rect = canvasRef.current?.getBoundingClientRect()
    const w = rect?.width ?? 840
    const h = rect?.height ?? 504
    const cols = Math.max(16, Math.floor(w / CELL_TARGET))
    const rows = Math.max(12, Math.floor(h / CELL_TARGET))
    gridRef.current = { cols, rows, cell: Math.min(w / cols, h / rows) }
    return { w, h, cols, rows }
  }, [])

  const spawnFood = useCallback((exclude: Cell[]): Cell => {
    const { cols, rows } = gridRef.current
    for (let attempt = 0; attempt < 120; attempt += 1) {
      const x = 1 + Math.floor(Math.random() * Math.max(1, cols - 2))
      const y = 1 + Math.floor(Math.random() * Math.max(1, rows - 2))
      if (!exclude.some((c) => c.x === x && c.y === y)) return { x, y }
    }
    return { x: Math.floor(cols / 2), y: Math.floor(rows / 2) }
  }, [])

  const resetSnake = useCallback(() => {
    const { cols, rows } = syncGrid()
    const cx = Math.floor(cols * 0.35)
    const cy = Math.floor(rows * 0.5)
    const start: Cell[] = Array.from({ length: 7 }, (_, i) => ({ x: cx - i, y: cy }))
    snakeRef.current = start
    prevSnakeRef.current = start.map((c) => ({ ...c }))
    dirRef.current = { x: 1, y: 0 }
    dirQueueRef.current = []
    foodRef.current = spawnFood(start)
    bonusRef.current = null
    eatPulseRef.current = 0
    stepAccRef.current = 0
  }, [spawnFood, syncGrid])

  const queueDir = useCallback((dx: number, dy: number) => {
    const queue = dirQueueRef.current
    const lastPlanned = queue.length > 0 ? queue[queue.length - 1] : dirRef.current
    if (lastPlanned.x === dx && lastPlanned.y === dy) return
    if (lastPlanned.x === -dx && lastPlanned.y === -dy) return
    if (queue.length < 2) {
      queue.push({ x: dx, y: dy })
    } else {
      queue[1] = { x: dx, y: dy }
    }
  }, [])

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    const t = clockRef.current
    const { cols, rows } = gridRef.current
    const cw = width / cols
    const ch = height / rows
    const unit = Math.min(cw, ch)

    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = palette.bg
    ctx.fillRect(0, 0, width, height)

    // Subtle botanical checkered stone tiles so movement scale feels crisp
    for (let x = 0; x < cols; x += 1) {
      for (let y = 0; y < rows; y += 1) {
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = `${palette.surface}66`
          ctx.fillRect(x * cw, y * ch, cw, ch)
        }
      }
    }

    // Soft perimeter glow frame indicating arena boundaries
    const borderGrad = ctx.createLinearGradient(0, 0, width, height)
    borderGrad.addColorStop(0, 'rgba(16, 185, 129, 0.28)')
    borderGrad.addColorStop(0.5, `${palette.accent}24`)
    borderGrad.addColorStop(1, 'rgba(16, 185, 129, 0.28)')
    ctx.strokeStyle = borderGrad
    ctx.lineWidth = 3
    ctx.strokeRect(1.5, 1.5, width - 3, height - 3)

    // ── Shaded 3D Apple with shadow, stem, leaf & specular shine ──
    const food = foodRef.current
    const fx = (food.x + 0.5) * cw
    const fy = (food.y + 0.5) * ch
    const appleR = unit * 0.4
    const pulse = 1 + Math.sin(t * 4.5) * 0.055

    // Ambient red glow beneath apple
    const glow = ctx.createRadialGradient(fx, fy, appleR * 0.2, fx, fy, appleR * 2.1)
    glow.addColorStop(0, 'rgba(239, 68, 68, 0.3)')
    glow.addColorStop(1, 'rgba(239, 68, 68, 0)')
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(fx, fy, appleR * 2.1, 0, Math.PI * 2)
    ctx.fill()

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)'
    ctx.beginPath()
    ctx.ellipse(fx, fy + appleR * 0.85, appleR * 0.85, appleR * 0.3, 0, 0, Math.PI * 2)
    ctx.fill()

    // Sculpted double-lobed apple silhouette
    ctx.save()
    ctx.translate(fx, fy)
    ctx.scale(pulse, pulse)
    const appleGrad = ctx.createRadialGradient(
      -appleR * 0.32,
      -appleR * 0.32,
      appleR * 0.1,
      0,
      0,
      appleR * 1.15
    )
    appleGrad.addColorStop(0, '#fca5a5')
    appleGrad.addColorStop(0.35, '#ef4444')
    appleGrad.addColorStop(0.85, '#b91c1c')
    appleGrad.addColorStop(1, '#7f1d1d')
    ctx.fillStyle = appleGrad
    ctx.beginPath()
    ctx.moveTo(0, -appleR * 0.72)
    ctx.bezierCurveTo(appleR * 0.65, -appleR * 1.12, appleR * 1.18, -appleR * 0.2, appleR * 0.72, appleR * 0.65)
    ctx.bezierCurveTo(appleR * 0.42, appleR * 1.05, appleR * 0.12, appleR * 0.92, 0, appleR * 0.82)
    ctx.bezierCurveTo(-appleR * 0.12, appleR * 0.92, -appleR * 0.42, appleR * 1.05, -appleR * 0.72, appleR * 0.65)
    ctx.bezierCurveTo(-appleR * 1.18, -appleR * 0.2, -appleR * 0.65, -appleR * 1.12, 0, -appleR * 0.72)
    ctx.closePath()
    ctx.fill()

    // Specular highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'
    ctx.beginPath()
    ctx.ellipse(-appleR * 0.35, -appleR * 0.28, appleR * 0.2, appleR * 0.32, -0.45, 0, Math.PI * 2)
    ctx.fill()

    // Stem + emerald leaf
    ctx.strokeStyle = '#78350f'
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(0, -appleR * 0.68)
    ctx.quadraticCurveTo(appleR * 0.12, -appleR * 1.2, appleR * 0.28, -appleR * 1.32)
    ctx.stroke()

    ctx.fillStyle = '#22c55e'
    ctx.beginPath()
    ctx.ellipse(appleR * 0.48, -appleR * 0.98, appleR * 0.42, appleR * 0.19, -0.45, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // ── Timed Golden Bonus Fruit with Countdown Ring ──
    if (bonusRef.current) {
      const b = bonusRef.current
      const bx = (b.x + 0.5) * cw
      const by = (b.y + 0.5) * ch
      const br = unit * 0.34
      const frac = Math.max(0, b.life / 6)

      const bGlow = ctx.createRadialGradient(bx, by, 2, bx, by, br * 2.4)
      bGlow.addColorStop(0, 'rgba(251, 191, 36, 0.42)')
      bGlow.addColorStop(1, 'transparent')
      ctx.fillStyle = bGlow
      ctx.beginPath()
      ctx.arc(bx, by, br * 2.4, 0, Math.PI * 2)
      ctx.fill()

      ctx.strokeStyle = '#fbbf24'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.arc(bx, by, unit * 0.48, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac)
      ctx.stroke()

      const orbGrad = ctx.createRadialGradient(bx - 3, by - 3, 1, bx, by, br)
      orbGrad.addColorStop(0, '#fef08a')
      orbGrad.addColorStop(0.55, '#f59e0b')
      orbGrad.addColorStop(1, '#b45309')
      ctx.fillStyle = orbGrad
      ctx.beginPath()
      ctx.arc(bx, by, br, 0, Math.PI * 2)
      ctx.fill()
    }

    // ── Smooth Spline-Interpolated Organic Viper Body ──
    const alpha = Math.max(
      0,
      Math.min(1, stepAccRef.current / Math.max(0.02, stepIntervalRef.current))
    )
    const snake = snakeRef.current
    const prev = prevSnakeRef.current

    if (snake.length > 1) {
      // Build base interpolated center points
      const rawPts = snake.map((seg, i) => {
        const p = prev[i] ?? seg
        const ix = p.x + (seg.x - p.x) * alpha
        const iy = p.y + (seg.y - p.y) * alpha
        return {
          x: (ix + 0.5) * cw,
          y: (iy + 0.5) * ch
        }
      })

      // Subdivide with smooth midpoint quadratic interpolation so corners curve organically
      const densePts: { x: number; y: number; progress: number; angle: number }[] = []
      const SUBS = 4
      for (let i = 0; i < rawPts.length - 1; i += 1) {
        const pPrev = rawPts[Math.max(0, i - 1)]
        const pCurr = rawPts[i]
        const pNext = rawPts[i + 1]
        const pAfter = rawPts[Math.min(rawPts.length - 1, i + 2)]

        const m0x = i === 0 ? pCurr.x : (pPrev.x + pCurr.x) / 2
        const m0y = i === 0 ? pCurr.y : (pPrev.y + pCurr.y) / 2
        const m1x = i === rawPts.length - 2 ? pNext.x : (pCurr.x + pNext.x) / 2
        const m1y = i === rawPts.length - 2 ? pNext.y : (pCurr.y + pNext.y) / 2

        for (let s = 0; s < SUBS; s += 1) {
          const u = s / SUBS
          const inv = 1 - u
          const x = inv * inv * m0x + 2 * inv * u * pCurr.x + u * u * m1x
          const y = inv * inv * m0y + 2 * inv * u * pCurr.y + u * u * m1y
          const tx = 2 * inv * (pCurr.x - m0x) + 2 * u * (m1x - pCurr.x)
          const ty = 2 * inv * (pCurr.y - m0y) + 2 * u * (m1y - pCurr.y)
          const fallbackTx = pCurr.x - pNext.x
          const fallbackTy = pCurr.y - pNext.y
          const angle = Math.atan2(
            Math.hypot(tx, ty) > 0.01 ? -ty : fallbackTy,
            Math.hypot(tx, ty) > 0.01 ? -tx : fallbackTx
          )
          const frac = (i + u) / (rawPts.length - 1)
          // Subtle lateral slither ripple along mid-body
          const waveStrength = Math.sin(frac * Math.PI) * unit * 0.09
          const slither = Math.sin(t * 9.5 - frac * snake.length * 0.85) * waveStrength
          const nx = -Math.sin(angle)
          const ny = Math.cos(angle)
          densePts.push({
            x: x + nx * slither,
            y: y + ny * slither,
            progress: 1 - frac,
            angle
          })
        }
        // Keep compiler happy with pAfter unused
        void pAfter
      }
      const tailRaw = rawPts[rawPts.length - 1]
      const tailPrev = rawPts[rawPts.length - 2]
      densePts.push({
        x: tailRaw.x,
        y: tailRaw.y,
        progress: 0,
        angle: Math.atan2(tailPrev.y - tailRaw.y, tailPrev.x - tailRaw.x)
      })

      const radiusAt = (progress: number) => {
        // Taper gracefully toward the tail, slightly fuller behind the neck
        const swallowBulge =
          eatPulseRef.current > 0
            ? Math.exp(-Math.pow((progress - (1 - eatPulseRef.current)) * 7, 2)) * unit * 0.12
            : 0
        const neckPinch = progress > 0.9 ? 1 - (progress - 0.9) * 1.4 : 1
        return unit * (0.1 + 0.34 * Math.pow(progress, 0.58)) * neckPinch + swallowBulge
      }

      // 1. Soft 3D ground drop shadow along spline
      ctx.save()
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)'
      for (let i = densePts.length - 1; i >= 0; i -= 1) {
        const pt = densePts[i]
        const r = radiusAt(pt.progress)
        ctx.beginPath()
        ctx.arc(pt.x, pt.y + 5.5, r * 1.04, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()

      // 2. Dark deep-forest belly / outline pass
      for (let i = densePts.length - 1; i >= 0; i -= 1) {
        const pt = densePts[i]
        const r = radiusAt(pt.progress)
        ctx.fillStyle = '#052e16'
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, r + 2.2, 0, Math.PI * 2)
        ctx.fill()
      }

      // 3. Cylindrical emerald-to-jade shaded body pass
      for (let i = densePts.length - 1; i >= 0; i -= 1) {
        const pt = densePts[i]
        const r = radiusAt(pt.progress)
        const grad = ctx.createRadialGradient(
          pt.x - r * 0.28,
          pt.y - r * 0.28,
          r * 0.1,
          pt.x,
          pt.y,
          r * 1.05
        )
        grad.addColorStop(0, '#6ee7b7')
        grad.addColorStop(0.45, '#10b981')
        grad.addColorStop(1, '#047857')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2)
        ctx.fill()
      }

      // 4. Crisp dorsal diamond viper markings + wet highlight ridge
      for (let i = densePts.length - 3; i >= 2; i -= 3) {
        const pt = densePts[i]
        const r = radiusAt(pt.progress)
        if (r < 3.5) continue
        ctx.save()
        ctx.translate(pt.x, pt.y)
        ctx.rotate(pt.angle)

        // Deep jade chevron diamond
        ctx.fillStyle = '#064e3b'
        ctx.beginPath()
        ctx.moveTo(r * 0.72, 0)
        ctx.lineTo(0, -r * 0.56)
        ctx.lineTo(-r * 0.72, 0)
        ctx.lineTo(0, r * 0.56)
        ctx.closePath()
        ctx.fill()

        // Inner golden-lime scale core
        ctx.fillStyle = i % 6 === 0 ? '#a7f3d0' : '#34d399'
        ctx.beginPath()
        ctx.moveTo(r * 0.36, 0)
        ctx.lineTo(0, -r * 0.26)
        ctx.lineTo(-r * 0.36, 0)
        ctx.lineTo(0, r * 0.26)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }

      // 5. Sculpted Viper Head with contoured cheeks, eye-tracking amber slit pupils & flicking tongue
      const head = rawPts[0]
      const neck = rawPts[1]
      const headAngle = Math.atan2(head.y - neck.y, head.x - neck.x)
      const hr = unit * 0.58
      const distToFood = Math.hypot(head.x - fx, head.y - fy)

      ctx.save()
      ctx.translate(head.x, head.y)
      ctx.rotate(headAngle)

      // Flicking forked crimson tongue (extends faster when hunting close to apple)
      const tongueCycle = Math.sin(t * (distToFood < unit * 5 ? 11 : 5.5))
      if (distToFood < unit * 5.5 || tongueCycle > 0.45) {
        const ext = Math.max(0.25, (tongueCycle + 1) / 2)
        const len = hr * (0.95 + 0.55 * ext)
        ctx.strokeStyle = '#ef4444'
        ctx.lineWidth = 2.1
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(hr * 0.88, 0)
        ctx.lineTo(len, 0)
        ctx.lineTo(len + 5.5, -3.6)
        ctx.moveTo(len, 0)
        ctx.lineTo(len + 5.5, 3.6)
        ctx.stroke()
      }

      // Head shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)'
      ctx.beginPath()
      ctx.ellipse(-2, 4, hr * 1.12, hr * 0.82, 0, 0, Math.PI * 2)
      ctx.fill()

      // Sculpted arrowhead viper skull
      const skullGrad = ctx.createRadialGradient(hr * 0.15, -hr * 0.2, hr * 0.1, 0, 0, hr * 1.25)
      skullGrad.addColorStop(0, '#6ee7b7')
      skullGrad.addColorStop(0.5, '#059669')
      skullGrad.addColorStop(1, '#064e3b')
      ctx.fillStyle = skullGrad
      ctx.strokeStyle = '#052e16'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(hr * 1.22, 0)
      ctx.bezierCurveTo(hr * 0.96, -hr * 0.58, hr * 0.15, -hr * 1.02, -hr * 0.58, -hr * 0.86)
      ctx.quadraticCurveTo(-hr * 1.02, 0, -hr * 0.58, hr * 0.86)
      ctx.bezierCurveTo(hr * 0.15, hr * 1.02, hr * 0.96, hr * 0.58, hr * 1.22, 0)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Crown diamond crest on forehead
      ctx.fillStyle = '#064e3b'
      ctx.beginPath()
      ctx.moveTo(hr * 0.38, 0)
      ctx.lineTo(-hr * 0.12, -hr * 0.34)
      ctx.lineTo(-hr * 0.56, 0)
      ctx.lineTo(-hr * 0.12, hr * 0.34)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#34d399'
      ctx.beginPath()
      ctx.moveTo(hr * 0.16, 0)
      ctx.lineTo(-hr * 0.12, -hr * 0.16)
      ctx.lineTo(-hr * 0.34, 0)
      ctx.lineTo(-hr * 0.12, hr * 0.16)
      ctx.closePath()
      ctx.fill()

      // Nostrils near snout
      ctx.fillStyle = '#022c22'
      ctx.beginPath()
      ctx.ellipse(hr * 0.8, -hr * 0.18, 1.8, 1.1, 0.3, 0, Math.PI * 2)
      ctx.ellipse(hr * 0.8, hr * 0.18, 1.8, 1.1, -0.3, 0, Math.PI * 2)
      ctx.fill()

      // Glowing amber reptile eyes with pupils tracking the apple direction
      const relFoodAngle = Math.atan2(fy - head.y, fx - head.x) - headAngle
      const lookX = Math.cos(relFoodAngle) * 1.2
      const lookY = Math.sin(relFoodAngle) * 0.8

      for (const side of [-1, 1]) {
        const ex = hr * 0.22
        const ey = side * hr * 0.46
        // Dark brow socket
        ctx.fillStyle = '#052e16'
        ctx.beginPath()
        ctx.ellipse(ex, ey, 5.4, 3.6, side * 0.26, 0, Math.PI * 2)
        ctx.fill()
        // Amber iris
        ctx.fillStyle = '#fbbf24'
        ctx.beginPath()
        ctx.ellipse(ex, ey, 4.4, 2.9, side * 0.26, 0, Math.PI * 2)
        ctx.fill()
        // Vertical reptile slit pupil
        ctx.fillStyle = '#09090b'
        ctx.beginPath()
        ctx.ellipse(ex + lookX, ey + lookY * 0.5, 1.15, 2.5, 0, 0, Math.PI * 2)
        ctx.fill()
        // White glint
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc(ex + 1.4, ey - 0.9, 1.0, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    // Eat burst particles
    for (const s of sparksRef.current) {
      ctx.fillStyle = s.color
      ctx.globalAlpha = Math.max(0, s.life * 2.1)
      ctx.beginPath()
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }, [])

  const engine = useGameEngine({
    gameId: 'neon-snake',
    initialLives: 3,
    onReset: () => {
      sparksRef.current = []
      clockRef.current = 0
      resetSnake()
      drawFrame()
    },
    onStart: () => {
      resetSnake()
      drawFrame()
    },
    onTick: (dt, actions: GameEngineActions) => {
      clockRef.current += dt
      if (eatPulseRef.current > 0) {
        eatPulseRef.current = Math.max(0, eatPulseRef.current - dt * 1.4)
      }
      if (bonusRef.current) {
        bonusRef.current.life -= dt
        if (bonusRef.current.life <= 0) bonusRef.current = null
      }

      const level = actions.getMetrics().level
      const interval = Math.max(0.068, 0.122 - (level - 1) * 0.0055)
      stepIntervalRef.current = interval
      stepAccRef.current += dt

      const rect = canvasRef.current?.getBoundingClientRect()
      const { cols, rows } = gridRef.current
      const cw = (rect?.width ?? 840) / cols
      const ch = (rect?.height ?? 504) / rows

      while (stepAccRef.current >= interval) {
        stepAccRef.current -= interval
        const queued = dirQueueRef.current.shift()
        if (queued) dirRef.current = queued

        const snake = snakeRef.current
        if (!snake.length) break
        prevSnakeRef.current = snake.map((c) => ({ ...c }))

        const head = { x: snake[0].x + dirRef.current.x, y: snake[0].y + dirRef.current.y }
        const hitWall = head.x < 0 || head.x >= cols || head.y < 0 || head.y >= rows
        const hitSelf = snake.slice(0, -1).some((s) => s.x === head.x && s.y === head.y)

        if (hitWall || hitSelf) {
          const ended = actions.loseLife(1)
          if (!ended) resetSnake()
          break
        }

        const ateFood = head.x === foodRef.current.x && head.y === foodRef.current.y
        const ateBonus =
          bonusRef.current !== null &&
          head.x === bonusRef.current.x &&
          head.y === bonusRef.current.y

        const nextSnake = [head, ...snake]
        if (!ateFood && !ateBonus) nextSnake.pop()
        snakeRef.current = nextSnake

        if (ateFood || ateBonus) {
          eatPulseRef.current = 1
          const sx = (head.x + 0.5) * cw
          const sy = (head.y + 0.5) * ch
          for (let i = 0; i < 16; i += 1) {
            const a = (Math.PI * 2 * i) / 16 + Math.random() * 0.25
            const mag = 75 + Math.random() * 75
            sparksRef.current.push({
              x: sx,
              y: sy,
              vx: Math.cos(a) * mag,
              vy: Math.sin(a) * mag,
              life: 0.45,
              size: 2.2 + Math.random() * 1.8,
              color: ateBonus ? '#fbbf24' : i % 3 === 0 ? '#34d399' : '#ef4444'
            })
          }
          actions.registerHit()
          actions.completeWord(ateBonus ? 'bonus' : 'apple', ateBonus ? 45 : 15)
          if (ateFood) {
            foodRef.current = spawnFood(nextSnake)
            if (!bonusRef.current && Math.random() < 0.3) {
              const spot = spawnFood([...nextSnake, foodRef.current])
              bonusRef.current = { x: spot.x, y: spot.y, life: 6 }
            }
          } else {
            bonusRef.current = null
          }
        }
      }

      sparksRef.current = sparksRef.current
        .map((s) => ({ ...s, x: s.x + s.vx * dt, y: s.y + s.vy * dt, life: s.life - dt }))
        .filter((s) => s.life > 0)

      drawFrame()
    },
    onKey: (char) => {
      if (char === 'w') queueDir(0, -1)
      if (char === 's') queueDir(0, 1)
      if (char === 'a') queueDir(-1, 0)
      if (char === 'd') queueDir(1, 0)
    },
    onSpecialKey: (key) => {
      if (key === 'ArrowUp') queueDir(0, -1)
      if (key === 'ArrowDown') queueDir(0, 1)
      if (key === 'ArrowLeft') queueDir(-1, 0)
      if (key === 'ArrowRight') queueDir(1, 0)
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Steer your viper with Arrow Keys or WASD · hunt shaded apples and golden orbs"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
