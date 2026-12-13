/**
 * Viper — Full-bleed Canvas 2D organic slithering snake game.
 * Uses the entire stage width & height (no inner double borders), smooth
 * quadratic Bezier spine interpolation, ground drop-shadow, tapered diamond-
 * scaled emerald body, sculpted viper head with slit eyes & flicking tongue,
 * and shaded glowing apples.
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
  const nextDirRef = useRef<Cell>({ x: 1, y: 0 })
  const foodRef = useRef<Cell>({ x: 18, y: 9 })
  const bonusRef = useRef<{ x: number; y: number; life: number } | null>(null)
  const sparksRef = useRef<EatSpark[]>([])
  const stepAccRef = useRef(0)
  const stepIntervalRef = useRef(0.12)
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
    for (let attempt = 0; attempt < 90; attempt += 1) {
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
    const start: Cell[] = [
      { x: cx, y: cy },
      { x: cx - 1, y: cy },
      { x: cx - 2, y: cy },
      { x: cx - 3, y: cy },
      { x: cx - 4, y: cy },
      { x: cx - 5, y: cy }
    ]
    snakeRef.current = start
    prevSnakeRef.current = start.map((c) => ({ ...c }))
    dirRef.current = { x: 1, y: 0 }
    nextDirRef.current = { x: 1, y: 0 }
    foodRef.current = spawnFood(start)
    bonusRef.current = null
    stepAccRef.current = 0
  }, [spawnFood, syncGrid])

  const queueDir = useCallback((dx: number, dy: number) => {
    const cur = dirRef.current
    if (cur.x === -dx && cur.y === -dy) return
    nextDirRef.current = { x: dx, y: dy }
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

    // Subtle full-bleed ambient terrain dots (no inner box border!)
    ctx.fillStyle = `${palette.line}55`
    for (let x = 1; x < cols; x += 2) {
      for (let y = 1; y < rows; y += 2) {
        ctx.beginPath()
        ctx.arc(x * cw, y * ch, 1.2, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    // Shaded Apple with soft ground shadow, stem, and twin leaves
    const food = foodRef.current
    const fx = (food.x + 0.5) * cw
    const fy = (food.y + 0.5) * ch
    const appleR = unit * 0.36
    const pulse = 1 + Math.sin(t * 5) * 0.06

    ctx.fillStyle = 'rgba(0,0,0,0.22)'
    ctx.beginPath()
    ctx.ellipse(fx, fy + appleR * 0.85, appleR * 0.9, appleR * 0.32, 0, 0, Math.PI * 2)
    ctx.fill()

    const appleGrad = ctx.createRadialGradient(
      fx - appleR * 0.3,
      fy - appleR * 0.3,
      appleR * 0.1,
      fx,
      fy,
      appleR * 1.1
    )
    appleGrad.addColorStop(0, '#ff7b7b')
    appleGrad.addColorStop(0.55, '#ef4444')
    appleGrad.addColorStop(1, '#991b1b')
    ctx.fillStyle = appleGrad
    ctx.beginPath()
    ctx.arc(fx, fy, appleR * pulse, 0, Math.PI * 2)
    ctx.fill()

    // Stem + leaf
    ctx.strokeStyle = '#78350f'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(fx, fy - appleR * 0.8)
    ctx.quadraticCurveTo(fx + 2, fy - appleR * 1.25, fx + 4, fy - appleR * 1.3)
    ctx.stroke()

    ctx.fillStyle = '#22c55e'
    ctx.beginPath()
    ctx.ellipse(
      fx + appleR * 0.45,
      fy - appleR * 0.95,
      appleR * 0.42,
      appleR * 0.2,
      -0.5,
      0,
      Math.PI * 2
    )
    ctx.fill()

    // Timed golden bonus fruit
    if (bonusRef.current) {
      const b = bonusRef.current
      const bx = (b.x + 0.5) * cw
      const by = (b.y + 0.5) * ch
      ctx.strokeStyle = palette.accent
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.arc(bx, by, unit * 0.46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (b.life / 6))
      ctx.stroke()
      ctx.fillStyle = palette.accent
      ctx.beginPath()
      ctx.arc(bx, by, unit * 0.28, 0, Math.PI * 2)
      ctx.fill()
    }

    // Smooth sub-cell interpolated spine
    const alpha = Math.max(
      0,
      Math.min(1, stepAccRef.current / Math.max(0.02, stepIntervalRef.current))
    )
    const snake = snakeRef.current
    const prev = prevSnakeRef.current

    if (snake.length > 1) {
      const pts = snake.map((seg, i) => {
        const p = prev[i] ?? seg
        const ix = p.x + (seg.x - p.x) * alpha
        const iy = p.y + (seg.y - p.y) * alpha
        // Natural sinusoidal slither perpendicular to travel
        const wave = i > 0 && i < snake.length - 1 ? Math.sin(t * 10 - i * 0.75) * (unit * 0.08) : 0
        const nextSeg = snake[Math.max(0, i - 1)]
        const dx = nextSeg.x - seg.x
        const dy = nextSeg.y - seg.y
        return {
          x: (ix + 0.5) * cw + (dy !== 0 ? wave : 0),
          y: (iy + 0.5) * ch + (dx !== 0 ? wave : 0)
        }
      })

      // 1. Soft 3D ground drop shadow along the snake body
      ctx.save()
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)'
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      for (let i = pts.length - 1; i >= 1; i -= 1) {
        const progress = 1 - i / pts.length
        const r = unit * (0.14 + 0.28 * Math.pow(progress, 0.65))
        ctx.lineWidth = r * 2
        ctx.beginPath()
        ctx.moveTo(pts[i].x, pts[i].y + 5)
        ctx.lineTo(pts[i - 1].x, pts[i - 1].y + 5)
        ctx.stroke()
      }
      ctx.restore()

      // 2. Smooth tapered organic body (outer dark-jade contour + bright emerald fill + dorsal scales)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      for (let i = pts.length - 1; i >= 1; i -= 1) {
        const p1 = pts[i]
        const p2 = pts[i - 1]
        const progress = 1 - i / pts.length
        const radius = unit * (0.12 + 0.3 * Math.pow(progress, 0.6))

        // Deep forest contour
        ctx.strokeStyle = '#064e3b'
        ctx.lineWidth = radius * 2 + 3
        ctx.beginPath()
        ctx.moveTo(p1.x, p1.y)
        ctx.lineTo(p2.x, p2.y)
        ctx.stroke()

        // Vibrant emerald body
        ctx.strokeStyle = '#10b981'
        ctx.lineWidth = radius * 2
        ctx.beginPath()
        ctx.moveTo(p1.x, p1.y)
        ctx.lineTo(p2.x, p2.y)
        ctx.stroke()

        // Glossy top dorsal ridge highlight + diamond scale chevron
        const mx = (p1.x + p2.x) / 2
        const my = (p1.y + p2.y) / 2
        const segAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x)
        ctx.save()
        ctx.translate(mx, my)
        ctx.rotate(segAngle)
        ctx.fillStyle = i % 2 === 0 ? '#047857' : '#34d399'
        ctx.beginPath()
        ctx.moveTo(radius * 0.55, 0)
        ctx.lineTo(0, -radius * 0.45)
        ctx.lineTo(-radius * 0.55, 0)
        ctx.lineTo(0, radius * 0.45)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }

      // 3. Sculpted Viper Head with flared cheeks, nostrils, glowing slit eyes & flicking forked tongue
      const head = pts[0]
      const neck = pts[1]
      const angle = Math.atan2(head.y - neck.y, head.x - neck.x)
      const hr = unit * 0.52
      const distToFood = Math.hypot(head.x - fx, head.y - fy)

      ctx.save()
      ctx.translate(head.x, head.y)
      ctx.rotate(angle)

      // Flicking forked crimson tongue
      if (distToFood < unit * 6 || Math.sin(t * 6.5) > 0.6) {
        const len = hr * 1.15 + 5 + Math.sin(t * 30) * 3
        ctx.strokeStyle = '#ef4444'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(hr * 0.9, 0)
        ctx.lineTo(len, 0)
        ctx.lineTo(len + 5, -3.5)
        ctx.moveTo(len, 0)
        ctx.lineTo(len + 5, 3.5)
        ctx.stroke()
      }

      // Pear-shaped viper skull
      const headGrad = ctx.createRadialGradient(hr * 0.2, 0, hr * 0.1, 0, 0, hr * 1.2)
      headGrad.addColorStop(0, '#34d399')
      headGrad.addColorStop(0.65, '#059669')
      headGrad.addColorStop(1, '#064e3b')
      ctx.fillStyle = headGrad
      ctx.strokeStyle = '#064e3b'
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(hr * 1.18, 0)
      ctx.bezierCurveTo(hr * 0.95, -hr * 0.65, hr * 0.1, -hr * 0.98, -hr * 0.62, -hr * 0.82)
      ctx.quadraticCurveTo(-hr * 1.0, 0, -hr * 0.62, hr * 0.82)
      ctx.bezierCurveTo(hr * 0.1, hr * 0.98, hr * 0.95, hr * 0.65, hr * 1.18, 0)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Subtle nostrils near snout
      ctx.fillStyle = '#022c22'
      ctx.beginPath()
      ctx.arc(hr * 0.72, -hr * 0.18, 1.3, 0, Math.PI * 2)
      ctx.arc(hr * 0.72, hr * 0.18, 1.3, 0, Math.PI * 2)
      ctx.fill()

      // Fierce amber reptile eyes with vertical slit pupils & white glint
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#fbbf24'
        ctx.beginPath()
        ctx.ellipse(hr * 0.2, side * hr * 0.44, 4.2, 2.9, side * 0.22, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#09090b'
        ctx.beginPath()
        ctx.ellipse(hr * 0.24, side * hr * 0.44, 1.1, 2.5, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc(hr * 0.34, side * hr * 0.44 - 0.8, 0.9, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    // Eat burst particles
    for (const s of sparksRef.current) {
      ctx.fillStyle = s.color
      ctx.globalAlpha = Math.max(0, s.life * 2)
      ctx.beginPath()
      ctx.arc(s.x, s.y, 2.6, 0, Math.PI * 2)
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
      if (bonusRef.current) {
        bonusRef.current.life -= dt
        if (bonusRef.current.life <= 0) bonusRef.current = null
      }

      const level = actions.getMetrics().level
      const interval = Math.max(0.068, 0.125 - (level - 1) * 0.006)
      stepIntervalRef.current = interval
      stepAccRef.current += dt

      const rect = canvasRef.current?.getBoundingClientRect()
      const { cols, rows } = gridRef.current
      const cw = (rect?.width ?? 840) / cols
      const ch = (rect?.height ?? 504) / rows

      while (stepAccRef.current >= interval) {
        stepAccRef.current -= interval
        dirRef.current = nextDirRef.current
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
          const sx = (head.x + 0.5) * cw
          const sy = (head.y + 0.5) * ch
          for (let i = 0; i < 14; i += 1) {
            const a = (Math.PI * 2 * i) / 14
            sparksRef.current.push({
              x: sx,
              y: sy,
              vx: Math.cos(a) * 105,
              vy: Math.sin(a) * 105,
              life: 0.42,
              color: ateBonus ? readCanvasPalette().accent : '#ef4444'
            })
          }
          actions.registerHit()
          actions.completeWord(ateBonus ? 'bonus' : 'apple', ateBonus ? 45 : 15)
          if (ateFood) {
            foodRef.current = spawnFood(nextSnake)
            if (!bonusRef.current && Math.random() < 0.28) {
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
